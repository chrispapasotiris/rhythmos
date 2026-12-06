//! Untrusted-JSON guard. Every byte entering the app from a file, a backup or
//! the network passes here BEFORE it becomes state. Mirrors the UI-side
//! `rhValidateBackup` so both layers agree (defense in depth).

use serde_json::Value;

pub const MAX_BYTES: usize = 10 * 1024 * 1024;
const MAX_ITEMS: usize = 50_000;
const MAX_STR: usize = 20_000;
const MAX_DEPTH: usize = 14;

#[derive(Debug, thiserror::Error)]
pub enum GuardError {
    #[error("size cap exceeded ({0} bytes)")]
    TooBig(usize),
    #[error("not valid JSON: {0}")]
    BadJson(String),
    #[error("schema: {0}")]
    Schema(String),
}

impl From<GuardError> for String {
    fn from(e: GuardError) -> String {
        e.to_string()
    }
}

pub fn validate_json(txt: &str) -> Result<(), GuardError> {
    if txt.len() > MAX_BYTES {
        return Err(GuardError::TooBig(txt.len()));
    }
    let v: Value = serde_json::from_str(txt).map_err(|e| GuardError::BadJson(e.to_string()))?;
    validate_value(&v)
}

pub fn validate_value(v: &Value) -> Result<(), GuardError> {
    let obj = v
        .as_object()
        .ok_or_else(|| GuardError::Schema("not an object".into()))?;
    for key in ["logs", "fixedDefs", "monthlyDefs", "courses", "reminders"] {
        let arr = obj
            .get(key)
            .and_then(Value::as_array)
            .ok_or_else(|| GuardError::Schema(format!("missing array: {key}")))?;
        if arr.len() > MAX_ITEMS {
            return Err(GuardError::Schema(format!("too many items in {key}")));
        }
    }
    if let Some(s) = obj.get("settings") {
        if !s.is_object() {
            return Err(GuardError::Schema("settings not an object".into()));
        }
    }
    if let Some(logs) = obj.get("logs").and_then(Value::as_array) {
        for (i, g) in logs.iter().enumerate() {
            let o = g
                .as_object()
                .ok_or_else(|| GuardError::Schema(format!("log #{i} not object")))?;
            for k in ["type", "id"] {
                if !o.get(k).map(Value::is_string).unwrap_or(false) {
                    return Err(GuardError::Schema(format!("log #{i} missing string {k}")));
                }
            }
            for k in ["start", "end", "dur"] {
                if !o
                    .get(k)
                    .and_then(Value::as_f64)
                    .map(f64::is_finite)
                    .unwrap_or(false)
                {
                    return Err(GuardError::Schema(format!("log #{i} bad number {k}")));
                }
            }
        }
    }
    walk(v, 0)
}

fn walk(v: &Value, depth: usize) -> Result<(), GuardError> {
    if depth > MAX_DEPTH {
        return Err(GuardError::Schema("depth cap exceeded".into()));
    }
    match v {
        Value::String(s) => {
            if s.len() > MAX_STR {
                Err(GuardError::Schema(format!(
                    "string too long ({} chars)",
                    s.len()
                )))
            } else {
                Ok(())
            }
        }
        Value::Number(n) => {
            if n.as_f64().map(f64::is_finite).unwrap_or(false) {
                Ok(())
            } else {
                Err(GuardError::Schema("non-finite number".into()))
            }
        }
        Value::Array(a) => a.iter().try_for_each(|x| walk(x, depth + 1)),
        Value::Object(o) => o.values().try_for_each(|x| walk(x, depth + 1)),
        _ => Ok(()),
    }
}

/// Command exposed to the UI so import validation can also run natively.
#[tauri::command]
pub fn validate_backup(json: String) -> Result<(), String> {
    validate_json(&json).map_err(String::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = r#"{"logs":[{"type":"fixed","id":"a","start":1,"end":2,"dur":1}],"fixedDefs":[],"monthlyDefs":[],"courses":[],"reminders":[]}"#;

    #[test]
    fn accepts_good() {
        assert!(validate_json(GOOD).is_ok());
    }
    #[test]
    fn rejects_missing_arrays() {
        assert!(validate_json(r#"{"logs":[]}"#).is_err());
    }
    #[test]
    fn rejects_bad_log_times() {
        let bad = GOOD.replace("\"start\":1", "\"start\":\"oops\"");
        assert!(validate_json(&bad).is_err());
    }
    #[test]
    fn rejects_giant_string() {
        let big = "x".repeat(MAX_STR + 1);
        let bad = format!(
            r#"{{"logs":[],"fixedDefs":[],"monthlyDefs":[],"courses":[],"reminders":[],"note":"{big}"}}"#
        );
        assert!(validate_json(&bad).is_err());
    }
    #[test]
    fn rejects_size_cap() {
        let big = " ".repeat(MAX_BYTES + 1);
        assert!(validate_json(&big).is_err());
    }
}
