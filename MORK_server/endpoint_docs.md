# MORK Server API Endpoints Documentation

This document provides comprehensive documentation for all available endpoints in the MORK server, including request details, argument types, namespace management, and response formats.

## Overview

The MORK server provides a REST-like API for managing and querying a knowledge space using MeTTa expressions. The server uses a specific request format where different types of data are sent in different parts of the HTTP request.

### Request Format

**URL Structure:**
```
GET/POST /{command}/{arg1}/{arg2}/{argN}?property1=value1&property2=value2
```

**Data Location Rules:**
- **Command Name**: Specified in URL path (e.g., `/busywait`, `/clear`, `/import`)
- **Arguments**: Sent as path segments after the command name (e.g., `/busywait/5000`)
- **Properties**: Sent as URL query parameters (e.g., `?format=metta&max_write=100`)
- **POST Body**: Only used for `transform` and `upload` commands to send large data payloads

**HTTP Methods:**
- **GET**: Used for most commands (busywait, clear, copy, count, explore, export, import, status, etc.)
- **POST**: Used only for `transform` and `upload` commands that require request body data

### URL Encoding Rules

Since arguments are passed as URL path segments, proper URL encoding is essential:

**Common Encodings:**
- Space: `%20` (e.g., `(test data)` → `(test%20data)`)
- Dollar sign: `%24` (e.g., `$x` → `%24x`)
- Forward slash: `%2F` (e.g., `/path` → `%2Fpath`)
- Colon: `%3A` (e.g., `bolt://` → `bolt%3A%2F%2F`)
- Parentheses: `%28` and `%29` (though often not required)

**Example Transformations:**
- `(test data $v)` → `(test%20data%20%24v)`
- `/output/path` → `%2Foutput%2Fpath`
- `bolt://localhost:7687` → `bolt%3A%2F%2Flocalhost%3A7687`

### Request Size Limits

- **URL Arguments**: Limited by HTTP URL length (typically ~2KB)
- **POST Body**: Can handle large payloads (used for `transform` and `upload`)
- **Query Parameters**: Limited by HTTP header size limits

### Argument Types
- **Expr**: MeTTa expression (S-expression format)
- **Flag**: Boolean flag (presence indicates true)
- **Int**: Signed 64-bit integer
- **UInt**: Unsigned 64-bit integer  
- **Path**: Byte array representing a path in the space
- **String**: UTF-8 string

### Namespace Management
The MORK server uses expression-based namespacing where:
- Expressions define subspaces within the knowledge space
- Paths are derived from expressions using prefix extraction
- Variables in expressions (`$var`) create dynamic path boundaries
- Constants create fixed path segments

---

## 1. busywait

**Purpose**: Tie up a worker thread for testing server behavior under load conditions.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| millis | UInt | Yes | Number of milliseconds to tie up the worker |

### Properties  
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr1 | Expr | No | Expression to lock for the duration of busy-wait |
| writer1 | Flag | No | If set, holds write permission over expr1, otherwise read permission |

### Request Example
```
GET /busywait/5000?expr1=(test%20data)&writer1
```

**Request Breakdown:**
- **Command**: `busywait` (in URL path)
- **Argument**: `millis=5000` (as path segment `/5000`)
- **Properties**: `expr1=(test data)` and `writer1` flag (as URL query parameters)
- **Note**: Spaces in expressions must be URL-encoded (`%20`)

### Response
```json
{
  "status": "success",
  "message": "ACK. Waiting"
}
```

### Namespace Impact
- If `expr1` is provided, acquires read/write lock on the specified expression's subspace
- No permanent changes to namespace structure

---

## 2. clear

**Purpose**: Clears all data at the specified path in the knowledge space.

**Consumes Worker**: No

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr | Expr | Yes | Expression defining subspace to clear (e.g., `(test (data $v) _)`) |

### Properties
None

### Request Example
```
GET /clear/(test%20data)
```

**Request Breakdown:**
- **Command**: `clear` (in URL path)
- **Argument**: `expr=(test data)` (as path segment, URL-encoded)
- **Properties**: None

### Response
```json
{
  "status": "success", 
  "message": "ACK. Cleared"
}
```

### Namespace Impact
- Removes all branches and values under the specified expression path
- Permanently deletes data in the targeted subspace
- Path derivation: Uses `till_constant_to_till_last_constant()` for prefix extraction

---

## 3. copy

**Purpose**: Copies contents from source expression to destination expression by reference (PathMap::graft operation).

**Consumes Worker**: No

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| src_expr | Expr | Yes | Source expression defining subspace to copy from |
| dst_expr | Expr | Yes | Destination expression defining subspace to copy to |

### Properties
None

### Request Example
```
GET /copy/(source%20data)/(dest%20data)
```

**Request Breakdown:**
- **Command**: `copy` (in URL path)
- **Arguments**: 
  - `src_expr=(source data)` (first path segment, URL-encoded)
  - `dst_expr=(dest data)` (second path segment, URL-encoded)
- **Properties**: None

### Response
```json
{
  "status": "success",
  "message": "ACK. Copied"
}
```

### Namespace Impact
- Creates reference-based copy from source to destination
- Destination subspace structure mirrors source
- Uses `till_constant_to_till_last_constant()` for both source and destination prefix extraction

---

## 4. count

**Purpose**: Returns count of values below the specified path. This is an asynchronous operation.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr | Expr | Yes | Expression defining location to count values |

### Properties
None

### Request Example
```
GET /count/(test%20data%20%24v)
```

**Request Breakdown:**
- **Command**: `count` (in URL path)
- **Argument**: `expr=(test data $v)` (as path segment, URL-encoded including `$` as `%24`)
- **Properties**: None

### Response
```json
{
  "status": "success",
  "message": "ACK. Starting Count"
}
```

### Result Retrieval
The actual count result is stored in the status system and can be retrieved using the `status` endpoint:

```json
{
  "CountResult": 42
}
```

### Namespace Impact
- Read-only operation on specified subspace
- Result stored in status system at the expression's path
- Uses `till_constant_to_till_last_constant()` for prefix extraction

---

## 5. explore

**Purpose**: Explore paths within an expression's subspace using breadth-first search with focus tokens.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr | Expr | Yes | Expression within the space to begin traversal |
| focus_token | Path | Yes | Encoded subset representation (empty string to start) |

### Properties
None

### Request Example
```
GET /explore/(test%20data)/
```

**Request Breakdown:**
- **Command**: `explore` (in URL path)
- **Arguments**:
  - `expr=(test data)` (first path segment, URL-encoded)
  - `focus_token=""` (second path segment, empty for initial exploration)
- **Properties**: None

### Response
Returns JSON array of exploration results (max 256 pairs):
```json
[
  {
    "token": [1, 2, 3, 4],
    "expr": "(test data value1)"
  },
  {
    "token": [1, 2, 3, 5], 
    "expr": "(test data value2)"
  }
]
```

### Usage Pattern
1. Start with empty `focus_token`
2. Use returned tokens for recursive exploration
3. Empty response `[]` indicates end of exploration path

### Namespace Impact
- Read-only traversal of expression subspace
- Uses `till_constant_to_till_last_constant()` for prefix extraction
- Tokens represent opaque navigation state

---

## 6. export

**Purpose**: Export data from the knowledge space in various formats.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| pattern | String | Yes | Pattern to specify expressions to export |
| template | String | Yes | Template to specify form of exported expressions |

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| format | String | No | Export format: "metta" (default), "json", "csv", "raw", "paths" |
| uri | String | No | File URL to export to (if provided, no data in response body) |
| max_write | UInt | No | Maximum number of expressions to export |

### Request Example
```
GET /export/%24x/%24x?format=metta&max_write=1000
```

**Request Breakdown:**
- **Command**: `export` (in URL path)
- **Arguments**:
  - `pattern=$x` (first path segment, `$` encoded as `%24`)
  - `template=$x` (second path segment, `$` encoded as `%24`)
- **Properties**: `format=metta` and `max_write=1000` (as URL query parameters)

### Response (Direct Export)
```
(expression1 data)
(expression2 data)  
(expression3 data)
```

### Response (File Export)
```json
{
  "status": "success",
  "message": "Output written to file: \"/path/to/file.metta\""
}
```

### Supported Formats
- **metta**: MeTTa S-expressions (default)
- **json**: JSON format (unimplemented)
- **csv**: Comma-separated values (unimplemented) 
- **raw**: Raw path debug format
- **paths**: Binary path serialization format

### Namespace Impact
- Read-only operation using pattern matching
- Uses `till_constant_to_till_last_constant()` for prefix extraction
- Pattern/template transformation applied during export

---

## 7. import

**Purpose**: Fetch remote files, parse them, and load data into the knowledge space.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| pattern | String | Yes | Pattern to specify expression structure in source data |
| template | String | Yes | Template to specify form of expressions in space |

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| uri | String | Yes | URI to fetch file from (http/https/file schemes) |

### Request Example
```
GET /import/%24x/(imported%20%24x)?uri=https://example.com/data.metta
```

**Request Breakdown:**
- **Command**: `import` (in URL path)
- **Arguments**:
  - `pattern=$x` (first path segment, `$` encoded as `%24`)
  - `template=(imported $x)` (second path segment, URL-encoded)
- **Properties**: `uri=https://example.com/data.metta` (as URL query parameter)

### Response
```json
{
  "status": "success", 
  "message": "ACK. Starting Import"
}
```

### Supported File Formats
- **metta**: MeTTa S-expressions (detected by .metta extension)
- **csv**: Comma-separated values (detected by .csv extension)
- **json**: JSON format (detected by .json extension)
- **paths**: Binary path format (detected by .paths extension)

### Namespace Impact
- Writes to subspace defined by template expression
- Uses `till_constant_to_full()` for write permission
- Asynchronous operation with status updates
- File format auto-detected from URI extension

### Status Tracking
Import progress and errors can be monitored via the status system at the template expression's path.

---

## 8. load_neo4j_triples (Neo4j Feature)

**Purpose**: Load triples from Neo4j database into the knowledge space.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| output_path | Path | Yes | Path where loaded data will be stored |
| neo4j_uri | String | Yes | URI to Neo4j instance |
| neo4j_user | String | Yes | Username for Neo4j access |
| neo4j_password | String | Yes | Password for Neo4j access |

### Properties
None

### Request Example
```
GET /load_neo4j_triples/%2Ftriples/bolt%3A%2F%2Flocalhost%3A7687/neo4j/password
```

**Request Breakdown:**
- **Command**: `load_neo4j_triples` (in URL path)
- **Arguments** (all as path segments, URL-encoded):
  - `output_path=/triples` (first path segment, `/` encoded as `%2F`)
  - `neo4j_uri=bolt://localhost:7687` (second path segment, `:` and `/` encoded)
  - `neo4j_user=neo4j` (third path segment)
  - `neo4j_password=password` (fourth path segment)
- **Properties**: None

### Response
```json
{
  "status": "success",
  "message": "Load Neo4j Triples query sent"
}
```

### Namespace Impact
- Writes Neo4j triples to specified output path
- Creates new subspace structure based on graph data

---

## 9. load_neo4j_node_properties (Neo4j Feature)

**Purpose**: Load node properties from Neo4j database.

**Consumes Worker**: Yes

### Arguments
Same as `load_neo4j_triples`

### Request Example
```
GET /load_neo4j_node_properties/%2Fproperties/bolt%3A%2F%2Flocalhost%3A7687/neo4j/password
```

**Request Breakdown:**
- **Command**: `load_neo4j_node_properties` (in URL path)
- **Arguments** (all as path segments, URL-encoded):
  - `output_path=/properties` (first path segment)
  - `neo4j_uri=bolt://localhost:7687` (second path segment)
  - `neo4j_user=neo4j` (third path segment)
  - `neo4j_password=password` (fourth path segment)
- **Properties**: None

### Response
```json
{
  "status": "success", 
  "message": "Load Neo4j Node Properties query sent"
}
```

---

## 10. load_neo4j_node_labels (Neo4j Feature)

**Purpose**: Load node labels from Neo4j database.

**Consumes Worker**: Yes

### Arguments
Same as `load_neo4j_triples`

### Request Example
```
GET /load_neo4j_node_labels/%2Flabels/bolt%3A%2F%2Flocalhost%3A7687/neo4j/password
```

**Request Breakdown:**
- **Command**: `load_neo4j_node_labels` (in URL path)
- **Arguments** (all as path segments, URL-encoded):
  - `output_path=/labels` (first path segment)
  - `neo4j_uri=bolt://localhost:7687` (second path segment)
  - `neo4j_user=neo4j` (third path segment)
  - `neo4j_password=password` (fourth path segment)
- **Properties**: None

### Response
```json
{
  "status": "success",
  "message": "Load Neo4j Node Labels query sent" 
}
```

---

## 11. metta_thread

**Purpose**: Runs a MeTTa execution thread at a specified location.

**Consumes Worker**: Yes

### Arguments
None

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| location | String | No | Thread ID/location (if not provided, auto-generated) |

### Request Example
```
GET /metta_thread?location=my_task
```

**Request Breakdown:**
- **Command**: `metta_thread` (in URL path)
- **Arguments**: None
- **Properties**: `location=my_task` (as URL query parameter)

### Response
```json
{
  "status": "success",
  "message": "Thread `my_task` was dispatched. Errors will be found at the status location: `(exec my_task)`"
}
```

### Namespace Impact
- Creates execution context at specified location
- Consumes expressions of form `(exec (<loc> <priority>) (, <patterns>) (, <templates>))`
- Status available at `(exec <location>)`

### Thread Execution
The thread will continuously process exec expressions until none remain. Execution status and errors can be monitored via the status system.

---

## 12. metta_thread_suspend

**Purpose**: Suspend a running MeTTa thread by moving its execution state to a suspend location.

**Consumes Worker**: No

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| thread_location | String | Yes | Location of thread to suspend |
| suspend_location | String | Yes | Location to store suspended execution state |

### Properties
None

### Request Example
```
GET /metta_thread_suspend/my_task/suspended_tasks
```

**Request Breakdown:**
- **Command**: `metta_thread_suspend` (in URL path)
- **Arguments**:
  - `thread_location=my_task` (first path segment)
  - `suspend_location=suspended_tasks` (second path segment)
- **Properties**: None

### Response
```json
{
  "status": "success",
  "message": "Ack. Thread my_task cleared, now frozen at `(suspended_tasks (exec (my_task $priorities) $patterns $templates))`"
}
```

### Namespace Impact
- Moves execution state from thread location to suspend location
- Clears active execution at thread location
- Suspended state can be restored later

---

## 13. status

**Purpose**: Returns status information for a specified path in the knowledge space.

**Consumes Worker**: No

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr | Expr | Yes | Expression to get status for |

### Properties
None

### Request Example
```
GET /status/(test%20data)
```

**Request Breakdown:**
- **Command**: `status` (in URL path)
- **Argument**: `expr=(test data)` (as path segment, URL-encoded)
- **Properties**: None

### Response Examples

**Path Clear**:
```json
{
  "PathClear": null
}
```

**Count Result**:
```json
{
  "CountResult": 42
}
```

**Fetch Error**:
```json
{
  "FetchError": {
    "status_code": 404,
    "log_message": "Resource not found"
  }
}
```

**Parse Error**:
```json
{
  "ParseError": {
    "log_message": "Invalid syntax in line 5"
  }
}
```

**Execution Error**:
```json
{
  "ExecError": "Pattern matching failed"
}
```

### Namespace Impact
- Read-only status query
- Uses `till_constant_to_till_last_constant()` for prefix extraction

---

## 14. status_stream

**Purpose**: Opens Server-Sent Events stream for real-time status monitoring.

**Consumes Worker**: No

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| expr | Expr | Yes | Expression to monitor for status changes |

### Properties
None

### Request Example
```
GET /status_stream/(test%20data)
```

**Request Breakdown:**
- **Command**: `status_stream` (in URL path)
- **Argument**: `expr=(test data)` (as path segment, URL-encoded)
- **Properties**: None

### Response
Server-Sent Events stream with Content-Type: `text/event-stream`:

```
data: {"PathClear": null}

data: {"CountResult": 42}

data: {"FetchError": {"status_code": 404, "log_message": "Not found"}}
```

### Stream Management
- Initial status sent immediately
- Subsequent updates sent as they occur
- Stream automatically cleaned up when client disconnects
- Uses `till_constant_to_till_last_constant()` for prefix extraction

---

## 15. stop

**Purpose**: Initiate server shutdown.

**Consumes Worker**: No

### Arguments
None

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| wait_for_idle | Flag | No | Wait for server to be idle before shutdown |

### Request Examples

**Immediate Shutdown**:
```
GET /stop
```

**Graceful Shutdown**:
```
GET /stop?wait_for_idle
```

**Request Breakdown:**
- **Command**: `stop` (in URL path)
- **Arguments**: None
- **Properties**: `wait_for_idle` flag (optional, as URL query parameter)

### Response

**Immediate**:
```json
{
  "status": "success",
  "message": "ACK. Initiating Shutdown. Connections will no longer be accepted"
}
```

**Graceful**:
```json
{
  "status": "success", 
  "message": "ACK. Shutdown will occur when server activity stops"
}
```

### Behavior
- **Immediate**: Server stops accepting new connections immediately
- **Graceful**: Server waits for 1 second of inactivity before shutdown

---

## 16. transform

**Purpose**: Apply pattern-template transformations across the knowledge space.

**Consumes Worker**: Yes

### Arguments
None (patterns and templates provided in POST body)

### Properties
None

### Request Example
```
POST /transform
Content-Type: application/octet-stream

(transform
  (, (pattern0 a)
     (pattern1 b)
     (pattern1 b d e $f)
  )
  (, (template0 c)
     (template1 d)
  )
)
```

**Request Breakdown:**
- **Command**: `transform` (in URL path)
- **Arguments**: None (patterns and templates provided in POST body)
- **Properties**: None
- **POST Body**: MeTTa S-expression containing transform specification

### Response
```json
{
  "status": "success",
  "message": "ACK. TransformMultiMulti dispatched"
}
```

### POST Body Format
The POST body must contain a MeTTa S-expression with the structure:
```
(transform
  (, <pattern1> <pattern2> ...)
  (, <template1> <template2> ...)
)
```

### Namespace Impact
- Applies transformations across multiple subspaces
- Acquires appropriate read/write permissions for patterns and templates
- Modifies knowledge space according to transformation rules

---

## 17. upload

**Purpose**: Upload data directly via POST request and load into knowledge space.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| pattern | String | Yes | Pattern to specify expression structure in uploaded data |
| template | String | Yes | Template to specify form of expressions in space |

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| format | String | No | Data format: "metta" (default), "json", "csv", "paths" |

### Request Example
```
POST /upload/%24x/(uploaded%20%24x)?format=metta
Content-Type: application/octet-stream

(data1 value1)
(data2 value2)
(data3 value3)
```

**Request Breakdown:**
- **Command**: `upload` (in URL path)
- **Arguments**:
  - `pattern=$x` (first path segment, `$` encoded as `%24`)
  - `template=(uploaded $x)` (second path segment, URL-encoded)
- **Properties**: `format=metta` (as URL query parameter)
- **POST Body**: Raw data in specified format (MeTTa S-expressions in this example)

### Response
```json
{
  "status": "success",
  "message": "ACK. Upload Successful"
}
```

### Supported Formats
- **metta**: MeTTa S-expressions (default)
- **csv**: Comma-separated values
- **json**: JSON format (unimplemented)
- **paths**: Binary path format

### Namespace Impact
- Writes to subspace defined by template expression
- Uses `till_constant_to_full()` for write permission
- Synchronous operation with immediate response

---

## 18. paths_resolved

**Purpose**: Returns JSON array of path-expression pairs with symbol resolution.

**Consumes Worker**: Yes

### Arguments
| Name | Type | Required | Description |
|------|------|----------|-------------|
| pattern | String | Yes | Pattern to select expressions |
| template | String | Yes | Template to render expressions |

### Properties
| Name | Type | Required | Description |
|------|------|----------|-------------|
| max_write | UInt | No | Maximum number of expressions to include |

### Request Example
```
GET /paths_resolved/%24x/%24x?max_write=100
```

**Request Breakdown:**
- **Command**: `paths_resolved` (in URL path)
- **Arguments**:
  - `pattern=$x` (first path segment, `$` encoded as `%24`)
  - `template=$x` (second path segment, `$` encoded as `%24`)
- **Properties**: `max_write=100` (as URL query parameter)

### Response
```json
[
  {
    "raw": "[1, 2, 3, 4, 5]",
    "expr": "(test data value1)"
  },
  {
    "raw": "[1, 2, 3, 4, 6]", 
    "expr": "(test data value2)"
  }
]
```

### Response Format
- **raw**: Debug string representation of internal path bytes
- **expr**: Symbol-resolved S-expression using pattern/template transformation

### Namespace Impact
- Read-only operation with pattern matching
- Uses `till_constant_to_till_last_constant()` for prefix extraction
- Applies pattern/template transformation during rendering

---

## Error Handling

### HTTP Status Codes
- **200**: Success
- **400**: Bad Request (invalid arguments, malformed expressions)
- **403**: Forbidden (permission denied)
- **404**: Not Found (resource not found)
- **409**: Conflict (resource locked, thread already running)
- **415**: Unsupported Media Type (invalid file format)
- **500**: Internal Server Error

### Error Response Format
```json
{
  "error": {
    "status_code": 400,
    "message": "Invalid expression syntax",
    "details": "Expected S-expression format"
  }
}
```

## Authentication & Security

Currently, the MORK server does not implement authentication or authorization mechanisms. All endpoints are publicly accessible. In production environments, consider implementing:

- API key authentication
- Rate limiting
- Input validation and sanitization
- Network-level access controls

## Performance Considerations

### Worker Thread Management
- Commands marked "Consumes Worker: Yes" require an available worker thread
- Server may return 503 Service Unavailable if no workers are available
- Use `busywait` endpoint to test server behavior under load

### Asynchronous Operations
- `count`, `import`, and `metta_thread` operations are asynchronous
- Use `status` or `status_stream` endpoints to monitor progress
- Results are stored in the status system for retrieval

### Memory and Storage
- Large imports/exports may consume significant memory
- File operations (import/export with URI) use temporary storage
- Consider `max_write` limits for large datasets

This documentation covers all available endpoints in the MORK server as of the current implementation. For the most up-to-date information, refer to the source code in `server/src/commands.rs`.