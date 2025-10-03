# Design Document

## Overview

The MORK Python client package will provide a clean, Pythonic interface to the MORK (MeTTa Optimal Reduction Kernel) server. The design follows the existing client architecture but enhances it with proper packaging, error handling, async support, and comprehensive API coverage. The package will be structured as a modern Python library with both synchronous and asynchronous interfaces, comprehensive documentation, and robust error handling.

The core design principle is to maintain the existing MORK client's functionality while making it more accessible, reliable, and feature-complete for Python developers. The package will abstract away the HTTP communication details while preserving MORK's unique features like namespace management, exploration tokens, and hypergraph operations.

## Architecture

### Package Structure
```
mork_client/
├── __init__.py              # Main package exports
├── client.py                # Core MORK client classes
├── async_client.py          # Async MORK client implementation
├── exceptions.py            # Custom exception classes
├── models.py                # Data models and request/response classes
├── exploration.py           # Hypergraph exploration utilities
├── namespace.py             # Namespace management utilities
├── utils.py                 # Helper functions and utilities
├── config.py                # Configuration management
└── py.typed                 # Type hints marker file
```

### Core Classes

#### MORKClient (Synchronous)
The main synchronous client class that provides all MORK server operations. Inherits design patterns from the existing client but with enhanced error handling and type safety.

#### AsyncMORKClient (Asynchronous)
Async version of the client using `aiohttp` for non-blocking operations. Provides the same interface as the synchronous client but with async/await support.

#### ManagedMORKClient
Enhanced version of the managed client that can start/stop MORK servers and handle lifecycle management.

#### ExplorationResult
Represents the result of hypergraph exploration operations, providing methods for navigation and traversal.

#### NamespaceContext
Context manager for scoped namespace operations with automatic cleanup.

## Components and Interfaces

### 1. Client Interface Layer

**MORKClient Class:**
```python
class MORKClient:
    def __init__(self, base_url: str = None, namespace: str = "{}", 
                 timeout: int = 30, **kwargs)
    
    # Core operations
    def transform(self, patterns: List[str], templates: List[str]) -> TransformResult
    def upload(self, data: str, pattern: str = "$x", template: str = "$x") -> UploadResult
    def download(self, pattern: str = "$x", template: str = "$x", max_results: int = None) -> DownloadResult
    
    # Data operations
    def import_data(self, uri: str, pattern: str = "$x", template: str = "$x", format: str = "metta") -> ImportResult
    def export_data(self, pattern: str, template: str, uri: str = None, format: str = "metta", max_write: int = None) -> ExportResult
    
    # Space operations
    def clear(self, pattern: str = "$x") -> ClearResult
    def copy(self, src_pattern: str, dst_pattern: str) -> CopyResult
    def count(self, pattern: str) -> CountResult
    
    # Exploration
    def explore(self, pattern: str, token: bytes = b"") -> ExplorationResult
    def paths_resolved(self, pattern: str, template: str, max_write: int = None) -> PathsResolvedResult
    
    # MeTTa execution
    def execute_metta(self, location: str = None) -> ExecutionResult
    def suspend_metta(self, location: str) -> SuspendResult
    
    # Status and management
    def status(self, expr: str) -> StatusResult
    def stop_server(self, wait_for_idle: bool = False) -> StopResult
    
    # Context management
    def work_at(self, namespace: str = None, **kwargs) -> NamespaceContext
    
    # Async context support
    def __enter__(self) -> 'MORKClient'
    def __exit__(self, exc_type, exc_val, exc_tb) -> None
```

### 2. Request/Response Models

**Base Models:**
```python
@dataclass
class MORKRequest:
    method: str
    endpoint: str
    data: Optional[str] = None
    params: Dict[str, Any] = field(default_factory=dict)
    headers: Dict[str, str] = field(default_factory=dict)

@dataclass
class MORKResponse:
    status_code: int
    data: Any
    headers: Dict[str, str]
    request_id: Optional[str] = None
```

**Operation-Specific Results:**
```python
@dataclass
class TransformResult(MORKResponse):
    def block(self, delay: float = 0.005, max_attempts: int = 16) -> Any
    def poll(self) -> Tuple[bool, Any]

@dataclass
class ExplorationResult(MORKResponse):
    tokens: List[bytes]
    expressions: List[str]
    
    def descend(self, index: int) -> 'ExplorationResult'
    def values(self) -> List[str]
    def children(self) -> Iterator['ExplorationResult']
```

### 3. Exception Hierarchy

```python
class MORKError(Exception):
    """Base exception for all MORK client errors"""
    pass

class MORKConnectionError(MORKError):
    """Raised when connection to MORK server fails"""
    pass

class MORKServerError(MORKError):
    """Raised when MORK server returns an error"""
    def __init__(self, status_code: int, message: str, server_message: str = None)

class MORKTimeoutError(MORKError):
    """Raised when operations timeout"""
    pass

class MORKValidationError(MORKError):
    """Raised when invalid parameters are provided"""
    pass

class MORKNamespaceError(MORKError):
    """Raised when namespace operations fail"""
    pass
```

### 4. Configuration Management

```python
@dataclass
class MORKConfig:
    base_url: str = "http://127.0.0.1:8000"
    default_namespace: str = "{}"
    timeout: int = 30
    max_retries: int = 3
    retry_delay: float = 1.0
    
    @classmethod
    def from_env(cls) -> 'MORKConfig'
    
    @classmethod
    def from_file(cls, path: str) -> 'MORKConfig'
```

### 5. Namespace Management

```python
class NamespaceContext:
    def __init__(self, client: MORKClient, namespace: str, finalization: Tuple[str, ...] = ())
    
    def __enter__(self) -> MORKClient
    def __exit__(self, exc_type, exc_val, exc_tb) -> None
    
    def and_clear(self) -> 'NamespaceContext'
    def and_time(self) -> 'NamespaceContext'
    def and_stop(self) -> 'NamespaceContext'
```

### 6. Async Interface

```python
class AsyncMORKClient:
    async def __aenter__(self) -> 'AsyncMORKClient'
    async def __aexit__(self, exc_type, exc_val, exc_tb) -> None
    
    # All methods from MORKClient but with async/await
    async def transform(self, patterns: List[str], templates: List[str]) -> TransformResult
    async def upload(self, data: str, pattern: str = "$x", template: str = "$x") -> UploadResult
    # ... etc
```

## Data Models

### Request Processing Flow
1. **Input Validation**: Validate parameters and format expressions
2. **Request Construction**: Build HTTP request with proper encoding
3. **Network Communication**: Send request with retry logic and timeout handling
4. **Response Processing**: Parse response and handle errors
5. **Result Construction**: Create appropriate result objects with helper methods

### Exploration Token Handling
- Tokens are handled as opaque byte arrays
- Automatic encoding/decoding for URL transmission
- Navigation methods abstract token manipulation
- Support for both breadth-first and depth-first traversal patterns

### Namespace Formatting
- Automatic namespace string formatting with `{}` placeholder substitution
- Hierarchical namespace support with proper scoping
- Context manager integration for automatic cleanup

## Error Handling

### Error Classification
1. **Network Errors**: Connection failures, timeouts, DNS issues
2. **Server Errors**: HTTP 4xx/5xx responses from MORK server
3. **Validation Errors**: Invalid parameters or malformed expressions
4. **Parsing Errors**: Failed to parse server responses
5. **Namespace Errors**: Invalid namespace operations or formatting

### Error Recovery Strategies
- **Automatic Retry**: For transient network errors with exponential backoff
- **Graceful Degradation**: Fallback to simpler operations when advanced features fail
- **Clear Error Messages**: Detailed error information with suggested fixes
- **Context Preservation**: Maintain operation context in error messages

### Status Monitoring
- Integration with MORK's status system for long-running operations
- Server-sent events support for real-time status updates
- Polling mechanisms with configurable intervals
- Progress callbacks for large operations

## Testing Strategy

### Unit Tests
- Mock HTTP responses for all client operations
- Test error handling and edge cases
- Validate request construction and parameter encoding
- Test namespace formatting and scoping logic

### Integration Tests
- Test against real MORK server instances
- Verify all endpoints and parameter combinations
- Test async/sync interface compatibility
- Validate exploration and navigation functionality

### Performance Tests
- Benchmark large data operations
- Test concurrent request handling
- Measure memory usage with large datasets
- Validate streaming operation efficiency

### Compatibility Tests
- Test across Python versions (3.8+)
- Verify async library compatibility
- Test with different MORK server versions
- Validate packaging and installation

## Implementation Phases

### Phase 1: Core Client (Synchronous)
- Basic HTTP client with all MORK endpoints
- Error handling and exception hierarchy
- Configuration management
- Request/response models

### Phase 2: Advanced Features
- Namespace management and context managers
- Exploration utilities and navigation
- Status monitoring and polling
- Retry logic and timeout handling

### Phase 3: Async Support
- Async client implementation
- Async context managers
- Streaming response handling
- Concurrent operation support

### Phase 4: Packaging and Distribution
- Setup.py and pyproject.toml configuration
- Documentation generation
- PyPI packaging and distribution
- CI/CD pipeline setup

## Dependencies

### Core Dependencies
- `requests`: HTTP client library (synchronous)
- `aiohttp`: Async HTTP client library
- `requests-sse`: Server-sent events support
- `urllib3`: URL encoding and parsing
- `typing-extensions`: Enhanced type hints for older Python versions

### Development Dependencies
- `pytest`: Testing framework
- `pytest-asyncio`: Async test support
- `pytest-mock`: Mocking utilities
- `black`: Code formatting
- `mypy`: Type checking
- `sphinx`: Documentation generation

### Optional Dependencies
- `pydantic`: Enhanced data validation (if needed)
- `rich`: Enhanced console output for CLI tools
- `click`: Command-line interface framework

## Security Considerations

### Input Validation
- Sanitize all user inputs before sending to server
- Validate URL formats and schemes
- Prevent injection attacks through expression parsing

### Network Security
- Support for HTTPS connections
- Certificate validation
- Timeout enforcement to prevent hanging connections

### Error Information
- Avoid exposing sensitive server information in error messages
- Log security-relevant events appropriately
- Sanitize error messages sent to users

## Performance Considerations

### Connection Management
- Connection pooling for multiple requests
- Keep-alive connections where appropriate
- Configurable connection timeouts

### Memory Management
- Streaming support for large data operations
- Lazy loading of exploration results
- Proper cleanup of resources in context managers

### Caching Strategy
- Optional caching of exploration results
- Configuration-based cache control
- Memory-efficient token storage