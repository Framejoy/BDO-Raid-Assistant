#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use tauri::{CustomMenuItem, Manager, SystemTray, SystemTrayEvent, SystemTrayMenu};

#[tauri::command]
fn load_external_json(relative_path: String) -> Result<String, String> {
    let mut path = std::env::current_exe().map_err(|e| e.to_string())?;
    path.pop();
    path.push("data");
    path.push(relative_path);
    fs::read_to_string(path).map_err(|e| format!("Ошибка чтения файла: {}", e))
}

#[tauri::command]
fn save_external_json(relative_path: String, content: String) -> Result<(), String> {
    let mut path = std::env::current_exe().map_err(|e| e.to_string())?;
    path.pop();
    path.push("data");
    path.push(relative_path);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(path, content).map_err(|e| format!("Ошибка сохранения: {}", e))
}

fn main() {
    let show = CustomMenuItem::new("show".to_string(), "Открыть BDO Assistant");
    let quit = CustomMenuItem::new("quit".to_string(), "Выход");
    let tray_menu = SystemTrayMenu::new().add_item(show).add_item(quit);
    let system_tray = SystemTray::new().with_menu(tray_menu);

    tauri::Builder::default()
        .system_tray(system_tray)
        .on_system_tray_event(|app, event| match event {
            SystemTrayEvent::MenuItemClick { id, .. } => match id.as_str() {
                "quit" => std::process::exit(0),
                "show" => {
                    if let Some(window) = app.get_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                        let _ = window.emit("tray-restored", true);
                    }
                }
                _ => {}
            },
            _ => {}
        })
        .on_window_event(|event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event.event() {
                event.window().hide().unwrap();
                let _ = event.window().emit("tray-minimized", true);
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![load_external_json, save_external_json])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
