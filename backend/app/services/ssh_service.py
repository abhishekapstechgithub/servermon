import re
import time
import paramiko
from typing import Tuple, Optional, Dict, Any
from app.utils.logger import get_logger

logger = get_logger(__name__)

RETRY_COUNT = 3
RETRY_DELAY = 5  # seconds


def _ssh_connect(host: str, port: int, username: str, password: str) -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        hostname=host,
        port=port,
        username=username,
        password=password,
        timeout=15,
        banner_timeout=15,
    )
    return client


def run_command(host: str, port: int, username: str, password: str, command: str) -> Tuple[bool, str]:
    """Run command via SSH with retry logic. Returns (success, output)."""
    last_error = ""
    for attempt in range(RETRY_COUNT):
        try:
            client = _ssh_connect(host, port, username, password)
            _, stdout, stderr = client.exec_command(command, timeout=30)
            output = stdout.read().decode().strip()
            err = stderr.read().decode().strip()
            client.close()
            return True, output or err
        except Exception as e:
            last_error = str(e)
            logger.warning(f"SSH attempt {attempt + 1}/{RETRY_COUNT} failed for {host}: {e}")
            if attempt < RETRY_COUNT - 1:
                time.sleep(RETRY_DELAY)
    return False, f"SSH failed after {RETRY_COUNT} attempts: {last_error}"


def get_resource_usage(host: str, port: int, username: str, password: str) -> Dict[str, Optional[float]]:
    """Get CPU, RAM, Disk usage from remote server."""
    results = {"cpu": None, "ram": None, "disk": None}
    try:
        client = _ssh_connect(host, port, username, password)

        # CPU
        _, out, _ = client.exec_command("top -bn1 | grep 'Cpu(s)' | awk '{print $2+$4}'", timeout=10)
        cpu_str = out.read().decode().strip()
        if cpu_str:
            results["cpu"] = float(cpu_str)

        # RAM
        _, out, _ = client.exec_command("free | awk '/Mem:/ {printf \"%.1f\", $3/$2 * 100}'", timeout=10)
        ram_str = out.read().decode().strip()
        if ram_str:
            results["ram"] = float(ram_str)

        # Disk
        _, out, _ = client.exec_command("df / | awk 'NR==2 {print $5}' | tr -d '%'", timeout=10)
        disk_str = out.read().decode().strip()
        if disk_str:
            results["disk"] = float(disk_str)

        client.close()
    except Exception as e:
        logger.error(f"Resource usage collection failed for {host}: {e}")
    return results


def check_condition(output: str, expected: str, condition: str) -> bool:
    """Check if command output matches expected based on condition."""
    if condition == "contains":
        return expected.lower() in output.lower()
    elif condition == "equals":
        return output.strip() == expected.strip()
    elif condition == "not_contains":
        return expected.lower() not in output.lower()
    elif condition == "regex":
        return bool(re.search(expected, output))
    return False
