use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Manager, RunEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

const DEFAULT_PORT: u16 = 8088;
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct BackendRuntime {
    port: u16,
    child: Option<Child>,
}

impl BackendRuntime {
    fn stop(&mut self) {
        if let Some(mut child) = self.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

impl Drop for BackendRuntime {
    fn drop(&mut self) {
        self.stop();
    }
}

struct BackendState(Mutex<BackendRuntime>);

fn probe_ping(port: u16) -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(250)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(300)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(300)));
    let request = format!(
        "GET /api/ping HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\n\r\n",
        port
    );
    if stream.write_all(request.as_bytes()).is_err() {
        return false;
    }
    let mut buf = [0u8; 64];
    match stream.read(&mut buf) {
        Ok(n) if n > 0 => {
            let head = String::from_utf8_lossy(&buf[..n]);
            head.starts_with("HTTP/1.1 200") || head.starts_with("HTTP/1.0 200")
        }
        _ => false,
    }
}

fn pick_available_port() -> u16 {
    if let Ok(listener) = TcpListener::bind(("127.0.0.1", DEFAULT_PORT)) {
        drop(listener);
        return DEFAULT_PORT;
    }
    if let Ok(listener) = TcpListener::bind(("127.0.0.1", 0)) {
        if let Ok(addr) = listener.local_addr() {
            return addr.port();
        }
    }
    DEFAULT_PORT
}

fn locate_backend_jar(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();

    if let Ok(resource_dir) = app.path().resource_dir() {
        candidates.push(resource_dir.join("backend.jar"));
        candidates.push(resource_dir.join("resources").join("backend.jar"));
    }

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            candidates.push(exe_dir.join("backend.jar"));
            candidates.push(exe_dir.join("resources").join("backend.jar"));
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("..").join("backend").join("target").join("backend-0.0.1-SNAPSHOT.jar"));
        candidates.push(cwd.join("backend").join("target").join("backend-0.0.1-SNAPSHOT.jar"));
    }

    candidates.into_iter().find(|path| path.is_file())
}

fn spawn_backend_if_needed(app: &tauri::AppHandle) -> BackendRuntime {
    // Reuse an already-running local backend (e.g., during `mvn spring-boot:run` dev)
    if probe_ping(DEFAULT_PORT) {
        return BackendRuntime {
            port: DEFAULT_PORT,
            child: None,
        };
    }

    let port = pick_available_port();
    let Some(jar_path) = locate_backend_jar(app) else {
        return BackendRuntime { port, child: None };
    };

    let mut cmd = Command::new("java");
    cmd.arg("-jar")
        .arg(&jar_path)
        .arg("--server.address=127.0.0.1")
        .arg(format!("--server.port={}", port))
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    // Store SQLite DB in the user's app data directory when running as a desktop app
    if let Ok(app_data_dir) = app.path().app_data_dir() {
        let _ = std::fs::create_dir_all(&app_data_dir);
        let db_path = app_data_dir.join("nihongoai.db");
        let jdbc_url = format!("jdbc:sqlite:{}?foreign_keys=on", db_path.display());
        cmd.arg(format!("--spring.datasource.url={}", jdbc_url));
        cmd.arg(format!("--spring.flyway.url={}", jdbc_url));
    }

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let child = cmd.spawn().ok();
    BackendRuntime { port, child }
}

#[tauri::command]
fn get_backend_url(state: tauri::State<'_, BackendState>) -> String {
    let port = state
        .0
        .lock()
        .map(|runtime| runtime.port)
        .unwrap_or(DEFAULT_PORT);
    format!("http://127.0.0.1:{}/api", port)
}

#[tauri::command]
fn check_backend_health(state: tauri::State<'_, BackendState>) -> bool {
    let port = state
        .0
        .lock()
        .map(|runtime| runtime.port)
        .unwrap_or(DEFAULT_PORT);
    probe_ping(port)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let runtime = spawn_backend_if_needed(app.handle());
            app.manage(BackendState(Mutex::new(runtime)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_backend_url, check_backend_health])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            if let Some(state) = app_handle.try_state::<BackendState>() {
                if let Ok(mut runtime) = state.0.lock() {
                    runtime.stop();
                }
            }
        }
    });
}
