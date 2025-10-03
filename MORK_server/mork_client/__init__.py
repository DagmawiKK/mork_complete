"""
MORK Python Client Package

A Python client library for interacting with the MORK (MeTTa Optimal Reduction Kernel) server.
Provides both synchronous and asynchronous interfaces for MORK operations.
"""

from .client import MORKClient
from .async_client import AsyncMORKClient
from .exceptions import (
    MORKError,
    MORKConnectionError,
    MORKServerError,
    MORKTimeoutError,
    MORKValidationError,
    MORKNamespaceError,
)
from .config import MORKConfig

__version__ = "0.1.0"
__author__ = "MORK Development Team"
__email__ = "dev@mork.ai"

# Main exports for easy access
__all__ = [
    "MORKClient",
    "AsyncMORKClient", 
    "MORKConfig",
    "MORKError",
    "MORKConnectionError",
    "MORKServerError",
    "MORKTimeoutError",
    "MORKValidationError",
    "MORKNamespaceError",
]

# Convenience alias
MORK = MORKClient