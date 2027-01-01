use crate::config::app_data_dir;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::sync::mpsc::{self, Sender};
use std::thread;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeletedMessageRecord {
    pub id: i64,
    pub chat_id: String,
    pub message_id: i64,
    pub sender_name: String,
    pub text: String,
    pub media_type: String,
    pub deleted_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EditHistoryRecord {
    pub id: i64,
    pub chat_id: String,
    pub message_id: i64,
    pub previous_text: String,
    pub new_text: String,
    pub edited_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecoyMessageRecord {
    pub id: i64,
    pub chat_id: String,
    pub text: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatAnalyticsRow {
    pub chat_id: String,
    pub message_count: i64,
    pub deleted_count: i64,
    pub edited_count: i64,
    pub last_activity: i64,
}

enum DbCmd {
    SaveDeleted {
        chat_id: String,
        message_id: i64,
        sender_name: String,
        text: String,
        media_type: String,
        deleted_at: i64,
    },
    ListDeleted {
        chat_id: Option<String>,
        limit: i64,
        reply: mpsc::Sender<Result<Vec<DeletedMessageRecord>, String>>,
    },
    SaveEdit {
        chat_id: String,
        message_id: i64,
        previous_text: String,
        new_text: String,
        edited_at: i64,
    },
    ListEdits {
        chat_id: String,
        message_id: Option<i64>,
        reply: mpsc::Sender<Result<Vec<EditHistoryRecord>, String>>,
    },
    SaveDecoy {
        chat_id: String,
        text: String,
        created_at: i64,
        reply: mpsc::Sender<Result<i64, String>>,
    },
    ListDecoy {
        chat_id: String,
        reply: mpsc::Sender<Result<Vec<DecoyMessageRecord>, String>>,
    },
    RecordMetric {
        chat_id: String,
        is_deleted: bool,
        is_edited: bool,
        ts: i64,
    },
    GetAnalytics {
        reply: mpsc::Sender<Result<Vec<ChatAnalyticsRow>, String>>,
    },
    ClearHistory {
        reply: mpsc::Sender<Result<(), String>>,
    },
}

pub struct HistoryStore {
    tx: Sender<DbCmd>,
}

impl HistoryStore {
    pub fn start() -> Self {
        let (tx, rx) = mpsc::channel::<DbCmd>();
        let db_path = app_data_dir().join("vayu_history.db");

        thread::Builder::new()
            .name("vayu-sqlite".to_string())
            .spawn(move || {
                let Ok(conn) = Connection::open(&db_path) else {
                    return;
                };
                let _ = init_schema(&conn);

                while let Ok(cmd) = rx.recv() {
                    match cmd {
                        DbCmd::SaveDeleted {
                            chat_id,
                            message_id,
                            sender_name,
                            text,
                            media_type,
                            deleted_at,
                        } => {
                            let _ = conn.execute(
                                "INSERT OR REPLACE INTO deleted_messages (chat_id, message_id, sender_name, text, media_type, deleted_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                                params![chat_id, message_id, sender_name, text, media_type, deleted_at],
                            );
                            let _ = bump_analytics(&conn, &chat_id, true, false, deleted_at);
                        }
                        DbCmd::ListDeleted { chat_id, limit, reply } => {
                            let res = query_deleted(&conn, chat_id.as_deref(), limit);
                            let _ = reply.send(res);
                        }
                        DbCmd::SaveEdit {
                            chat_id,
                            message_id,
                            previous_text,
                            new_text,
                            edited_at,
                        } => {
                            let _ = conn.execute(
                                "INSERT INTO edit_history (chat_id, message_id, previous_text, new_text, edited_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                                params![chat_id, message_id, previous_text, new_text, edited_at],
                            );
                            let _ = bump_analytics(&conn, &chat_id, false, true, edited_at);
                        }
                        DbCmd::ListEdits { chat_id, message_id, reply } => {
                            let res = query_edits(&conn, &chat_id, message_id);
                            let _ = reply.send(res);
                        }
                        DbCmd::SaveDecoy { chat_id, text, created_at, reply } => {
                            let res = conn
                                .execute(
                                    "INSERT INTO decoy_messages (chat_id, text, created_at) VALUES (?1, ?2, ?3)",
                                    params![chat_id, text, created_at],
                                )
                                .map(|_| conn.last_insert_rowid())
                                .map_err(|e| e.to_string());
                            let _ = reply.send(res);
                        }
                        DbCmd::ListDecoy { chat_id, reply } => {
                            let res = query_decoy(&conn, &chat_id);
                            let _ = reply.send(res);
                        }
                        DbCmd::RecordMetric {
                            chat_id,
                            is_deleted,
                            is_edited,
                            ts,
                        } => {
                            let _ = bump_analytics(&conn, &chat_id, is_deleted, is_edited, ts);
                        }
                        DbCmd::GetAnalytics { reply } => {
                            let res = query_analytics(&conn);
                            let _ = reply.send(res);
                        }
                        DbCmd::ClearHistory { reply } => {
                            let res = conn
                                .execute_batch(
                                    "DELETE FROM deleted_messages; DELETE FROM edit_history; DELETE FROM chat_analytics;",
                                )
                                .map_err(|e| e.to_string());
                            let _ = reply.send(res);
                        }
                    }
                }
            })
            .expect("sqlite thread");

        Self { tx }
    }

    pub fn save_deleted(
        &self,
        chat_id: String,
        message_id: i64,
        sender_name: String,
        text: String,
        media_type: String,
        deleted_at: i64,
    ) {
        let _ = self.tx.send(DbCmd::SaveDeleted {
            chat_id,
            message_id,
            sender_name,
            text,
            media_type,
            deleted_at,
        });
    }

    pub fn list_deleted(
        &self,
        chat_id: Option<String>,
        limit: i64,
    ) -> Result<Vec<DeletedMessageRecord>, String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::ListDeleted {
                chat_id,
                limit,
                reply: rtx,
            })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }

    pub fn save_edit(
        &self,
        chat_id: String,
        message_id: i64,
        previous_text: String,
        new_text: String,
        edited_at: i64,
    ) {
        let _ = self.tx.send(DbCmd::SaveEdit {
            chat_id,
            message_id,
            previous_text,
            new_text,
            edited_at,
        });
    }

    pub fn list_edits(
        &self,
        chat_id: String,
        message_id: Option<i64>,
    ) -> Result<Vec<EditHistoryRecord>, String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::ListEdits {
                chat_id,
                message_id,
                reply: rtx,
            })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }

    pub fn save_decoy_message(
        &self,
        chat_id: String,
        text: String,
        created_at: i64,
    ) -> Result<i64, String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::SaveDecoy {
                chat_id,
                text,
                created_at,
                reply: rtx,
            })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }

    pub fn list_decoy_messages(&self, chat_id: String) -> Result<Vec<DecoyMessageRecord>, String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::ListDecoy {
                chat_id,
                reply: rtx,
            })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }

    pub fn record_metric(&self, chat_id: String, is_deleted: bool, is_edited: bool, ts: i64) {
        let _ = self.tx.send(DbCmd::RecordMetric {
            chat_id,
            is_deleted,
            is_edited,
            ts,
        });
    }

    pub fn get_analytics(&self) -> Result<Vec<ChatAnalyticsRow>, String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::GetAnalytics { reply: rtx })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }

    pub fn clear_history(&self) -> Result<(), String> {
        let (rtx, rrx) = mpsc::channel();
        self.tx
            .send(DbCmd::ClearHistory { reply: rtx })
            .map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }
}

fn init_schema(conn: &Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
        PRAGMA synchronous=NORMAL;
        CREATE TABLE IF NOT EXISTS deleted_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id TEXT NOT NULL,
            message_id INTEGER NOT NULL,
            sender_name TEXT NOT NULL DEFAULT '',
            text TEXT NOT NULL DEFAULT '',
            media_type TEXT NOT NULL DEFAULT '',
            deleted_at INTEGER NOT NULL,
            UNIQUE(chat_id, message_id)
        );
        CREATE TABLE IF NOT EXISTS edit_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id TEXT NOT NULL,
            message_id INTEGER NOT NULL,
            previous_text TEXT NOT NULL DEFAULT '',
            new_text TEXT NOT NULL DEFAULT '',
            edited_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS decoy_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id TEXT NOT NULL,
            text TEXT NOT NULL DEFAULT '',
            created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_analytics (
            chat_id TEXT PRIMARY KEY,
            message_count INTEGER NOT NULL DEFAULT 0,
            deleted_count INTEGER NOT NULL DEFAULT 0,
            edited_count INTEGER NOT NULL DEFAULT 0,
            last_activity INTEGER NOT NULL DEFAULT 0
        );",
    )
}

fn bump_analytics(
    conn: &Connection,
    chat_id: &str,
    is_deleted: bool,
    is_edited: bool,
    ts: i64,
) -> Result<(), rusqlite::Error> {
    let msg_inc = if !is_deleted && !is_edited { 1 } else { 0 };
    let del_inc = if is_deleted { 1 } else { 0 };
    let edit_inc = if is_edited { 1 } else { 0 };
    conn.execute(
        "INSERT INTO chat_analytics (chat_id, message_count, deleted_count, edited_count, last_activity)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(chat_id) DO UPDATE SET
           message_count = message_count + excluded.message_count,
           deleted_count = deleted_count + excluded.deleted_count,
           edited_count = edited_count + excluded.edited_count,
           last_activity = MAX(last_activity, excluded.last_activity)",
        params![chat_id, msg_inc, del_inc, edit_inc, ts],
    )?;
    Ok(())
}

fn query_deleted(
    conn: &Connection,
    chat_id: Option<&str>,
    limit: i64,
) -> Result<Vec<DeletedMessageRecord>, String> {
    let capped = limit.clamp(1, 500);
    if let Some(cid) = chat_id {
        let mut stmt = conn
            .prepare("SELECT id, chat_id, message_id, sender_name, text, media_type, deleted_at FROM deleted_messages WHERE chat_id = ?1 ORDER BY deleted_at DESC LIMIT ?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![cid, capped], |row| {
                Ok(DeletedMessageRecord {
                    id: row.get(0)?,
                    chat_id: row.get(1)?,
                    message_id: row.get(2)?,
                    sender_name: row.get(3)?,
                    text: row.get(4)?,
                    media_type: row.get(5)?,
                    deleted_at: row.get(6)?,
                })
            })
            .map_err(|e| e.to_string())?;
        return rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string());
    }
    let mut stmt = conn
        .prepare("SELECT id, chat_id, message_id, sender_name, text, media_type, deleted_at FROM deleted_messages ORDER BY deleted_at DESC LIMIT ?1")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![capped], |row| {
            Ok(DeletedMessageRecord {
                id: row.get(0)?,
                chat_id: row.get(1)?,
                message_id: row.get(2)?,
                sender_name: row.get(3)?,
                text: row.get(4)?,
                media_type: row.get(5)?,
                deleted_at: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

fn query_edits(
    conn: &Connection,
    chat_id: &str,
    message_id: Option<i64>,
) -> Result<Vec<EditHistoryRecord>, String> {
    if let Some(mid) = message_id {
        let mut stmt = conn
            .prepare("SELECT id, chat_id, message_id, previous_text, new_text, edited_at FROM edit_history WHERE chat_id = ?1 AND message_id = ?2 ORDER BY edited_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![chat_id, mid], |row| {
                Ok(EditHistoryRecord {
                    id: row.get(0)?,
                    chat_id: row.get(1)?,
                    message_id: row.get(2)?,
                    previous_text: row.get(3)?,
                    new_text: row.get(4)?,
                    edited_at: row.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?;
        return rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string());
    }
    let mut stmt = conn
        .prepare("SELECT id, chat_id, message_id, previous_text, new_text, edited_at FROM edit_history WHERE chat_id = ?1 ORDER BY edited_at DESC LIMIT 200")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![chat_id], |row| {
            Ok(EditHistoryRecord {
                id: row.get(0)?,
                chat_id: row.get(1)?,
                message_id: row.get(2)?,
                previous_text: row.get(3)?,
                new_text: row.get(4)?,
                edited_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

fn query_decoy(conn: &Connection, chat_id: &str) -> Result<Vec<DecoyMessageRecord>, String> {
    let mut stmt = conn
        .prepare("SELECT id, chat_id, text, created_at FROM decoy_messages WHERE chat_id = ?1 ORDER BY created_at ASC LIMIT 200")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![chat_id], |row| {
            Ok(DecoyMessageRecord {
                id: row.get(0)?,
                chat_id: row.get(1)?,
                text: row.get(2)?,
                created_at: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

fn query_analytics(conn: &Connection) -> Result<Vec<ChatAnalyticsRow>, String> {
    let mut stmt = conn
        .prepare("SELECT chat_id, message_count, deleted_count, edited_count, last_activity FROM chat_analytics ORDER BY message_count DESC LIMIT 100")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(ChatAnalyticsRow {
                chat_id: row.get(0)?,
                message_count: row.get(1)?,
                deleted_count: row.get(2)?,
                edited_count: row.get(3)?,
                last_activity: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}
