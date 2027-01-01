import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/tauri";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/api/shell";
import * as XLSX from "xlsx";
import { Siege3DMap } from "./components/Siege3DMap";

type Tab = "raid" | "classes" | "siege3d" | "gear" | "settings";

interface Member {
  id: string;
  name: string;
  cls: string;
  gs: number;
  group: "Main Ball (СФ)" | "Фланг" | "Анти-фланг" | "Деф / Пушки";
}

const ALL_CLASSES = [
  "Страйкер (Авак)", "Фурия (Авак)", "Волшебник (Насл)", "Волшебница (Насл)",
  "Валькирия (Авак)", "Воин (Авак)", "Берсерк (Насл)", "Ниндзя (Насл)",
  "Куноичи (Насл)", "Лучник", "Лучница (Насл)", "Шай", "Драканиа (Авак)",
  "Мудрец (Авак)", "Нова (Авак)", "Хассашин (Авак)", "Корсар (Авак)",
  "Мэгу (Насл)", "Уса (Насл)", "Тоса (Насл)", "Мертвый Глаз"
];

const PHRASE_WHEEL = {
  normal: [
    "СФ стяжка через 3-2-1, даём урон!",
    "Фланг заходит в спину вражеским магам!",
    "Откат в неуязах на регрупп к кипу!",
    "Шай даёт бафы и ульту по команде!",
    "Фокус вражеских пушек и слонов!"
  ],
  meme: [
    "ПАЦАНЫ СФ ВЪЕХАЛ, НЕ СПИМ, НАЖИМАЕМ КНОПКИ!",
    "ФЛАНГ РЕЖЕТ ЗАДНЮЮ ЛИНИЮ, КТО УМЕР — ТОТ БЕЗ ПРЕМИИ!",
    "ТАПКИ В ПОЛ, СЪЕБЫВАЕМ В НЕУЯЗАХ НА РЕГРУПП!",
    "ШАЙКА ДУДИТ В ДУДКУ, ДЕЛАЕМ ГРЯЗЬ!",
    "СЛОН ПОШЁЛ ТОПТАТЬ, ПРИКРЫВАЕМ ЖОПУ СЛОНУ!"
  ]
};

export default function App() {
  const [tab, setTab] = useState<Tab>("raid");
  const [memeMode, setMemeMode] = useState(false);
  const [server, setServer] = useState("RU");
  const [difficulty, setDifficulty] = useState<"easy" | "pro">("pro");
  const [siegeFormat, setSiegeFormat] = useState<"node" | "build" | "castle" | "3x3">("node");
  const [isTrayMinimized, setIsTrayMinimized] = useState(false);

  const [members, setMembers] = useState<Member[]>([
    { id: "1", name: "Framejoy", cls: "Страйкер (Авак)", gs: 765, group: "Main Ball (СФ)" },
    { id: "2", name: "Kens1ro", cls: "Волшебник (Насл)", gs: 750, group: "Main Ball (СФ)" },
    { id: "3", name: "ShadowStep", cls: "Ниндзя (Насл)", gs: 758, group: "Фланг" },
    { id: "4", name: "HealBot", cls: "Шай", gs: 740, group: "Main Ball (СФ)" }
  ]);

  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; memberId: string } | null>(null);
  const [classJson, setClassJson] = useState<string>("");
  const [isEditingClass, setIsEditingClass] = useState(false);
  const [diffModal, setDiffModal] = useState<{ items: { id: string; text: string; checked: boolean }[] } | null>(null);
  const [garmothUrl, setGarmothUrl] = useState("https://garmoth.com/character/c7uf0duDin");

  useEffect(() => {
    const u1 = listen("tray-minimized", () => setIsTrayMinimized(true));
    const u2 = listen("tray-restored", () => setIsTrayMinimized(false));
    invoke<string>("load_external_json", { relativePath: "classes/striker.json" })
      .then(setClassJson)
      .catch(() => setClassJson('{\n  "info": "Нажми Edit, чтобы редактировать базу класса прямо в .exe"\n}'));
    return () => { u1.then(f => f()); u2.then(f => f()); };
  }, []);

  const handleMemberClick = (e: React.MouseEvent, m: Member) => {
    if (e.shiftKey) {
      const nextGroup = m.group === "Main Ball (СФ)" ? "Фланг" : "Main Ball (СФ)";
      setMembers(prev => prev.map(x => x.id === m.id ? { ...x, group: nextGroup } : x));
    } else if (e.ctrlKey) {
      setTab("classes");
    } else if (e.altKey) {
      setMembers(prev => [...prev, { ...m, id: Date.now().toString(), name: m.name + "_alt" }]);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, memberId: string) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, memberId });
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target?.result, { type: "binary" });
      const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
      const imported: Member[] = rows.map((r, i) => ({
        id: Date.now() + "_" + i,
        name: r.Name || r.Ник || `Игрок_${i + 1}`,
        cls: r.Class || r.Класс || "Страйкер (Авак)",
        gs: Number(r.GS || r.ГС || 730),
        group: "Main Ball (СФ)"
      }));
      if (imported.length) setMembers(imported);
    };
    reader.readAsBinaryString(file);
  };

  const checkUpdates = () => {
    setDiffModal({
      items: [
        { id: "1", text: `[${server}] Обновлены тайминги осадных орудий и ХП кипов по последнему патчу`, checked: true },
        { id: "2", text: "Страйкер (Авак): добавлена срезка Захват -> Удар коленом для PvP", checked: true },
        { id: "3", text: "Garmoth: обновлены рекомендованные споты фарма под 380+ AP (Храм Магайи)", checked: false }
      ]
    });
  };

  const saveClassEdits = async () => {
    await invoke("save_external_json", { relativePath: "classes/striker.json", content: classJson });
    setIsEditingClass(false);
  };

  const submitToCommunity = () => {
    const title = encodeURIComponent("Community Update: Правки классов / тактик");
    const body = encodeURIComponent("Предлагаю обновить базу знаний:\n```json\n" + classJson.slice(0, 1000) + "\n```");
    open(`https://github.com/Framejoy/BDO-Raid-Assistant/issues/new?title=${title}&body=${body}`);
  };

  return (
    <div onClick={() => setCtxMenu(null)} style={{ display: "flex", height: "100vh", userSelect: "none" }}>
      <aside style={{ width: 240, background: "#161922", padding: 16, display: "flex", flexDirection: "column", gap: 8, borderRight: "1px solid #2a2f3d" }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18, color: "#f59e0b" }}>
          {memeMode ? "BDO Осадный Завод 🏭" : "BDO Raid Assistant"}
        </h2>

        {[
          { id: "raid", label: memeMode ? "⚔️ Сборка Стада (Рейд)" : "⚔️ Билдостроение Рейда" },
          { id: "classes", label: memeMode ? "🦍 Кнопки и Срезки" : "📚 Классы, Комбы, Морфы" },
          { id: "siege3d", label: memeMode ? "🏰 3D Стройка Кипа" : "🏰 3D Карта и Застройка" },
          { id: "gear", label: memeMode ? "💎 Писькомер (Гир/Garmoth)" : "💎 Гир-планер и Альянс" },
          { id: "settings", label: "⚙️ Настройки и Ветки" }
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as Tab)}
            style={{
              padding: "10px 12px", textAlign: "left", borderRadius: 8, border: "none", cursor: "pointer",
              background: tab === item.id ? "#2563eb" : "#1e222d", color: "#fff", fontWeight: 600
            }}
          >
            {item.label}
          </button>
        ))}

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          <button onClick={checkUpdates} style={{ padding: 10, borderRadius: 8, border: "1px solid #10b981", background: "transparent", color: "#10b981", cursor: "pointer" }}>
            🔄 Обновить инфу ({server})
          </button>
          <button onClick={submitToCommunity} style={{ padding: 8, borderRadius: 8, border: "1px solid #6366f1", background: "transparent", color: "#a5b4fc", cursor: "pointer", fontSize: 12 }}>
            🚀 Отправить правки в комьюнити
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: 20, overflowY: "auto" }}>
        {tab === "raid" && (
          <div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16, alignItems: "center" }}>
              <select value={siegeFormat} onChange={e => setSiegeFormat(e.target.value as any)} style={selStyle}>
                <option value="node">Нодовый захват</option>
                <option value="build">Нодовая постройка</option>
                <option value="castle">Замковая осада</option>
                <option value="3x3">Засетапленная 3х3</option>
              </select>

              <button onClick={() => setDifficulty(d => d === "easy" ? "pro" : "easy")} style={btnStyle}>
                Сложность отыгрыша: {difficulty === "pro" ? "Макс. Профит (Хард)" : "Дефолт (Чилл)"}
              </button>

              <label style={{ ...btnStyle, background: "#059669" }}>
                📥 Загрузить Excel / CSV
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} style={{ display: "none" }} />
              </label>

              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                Хоткеи: ПКМ — сменить класс | Shift+ЛКМ — в Фланг/СФ | Ctrl+ЛКМ — комбы класса
              </span>
            </div>

            <div style={{ background: "#161922", padding: 12, borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: "#f59e0b", marginBottom: 8 }}>
                🎡 Колесо фраз ПЛа / РЛа (клик копирует колл в буфер):
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(memeMode ? PHRASE_WHEEL.meme : PHRASE_WHEEL.normal).map((phrase, idx) => (
                  <button
                    key={idx}
                    onClick={() => navigator.clipboard.writeText(phrase)}
                    style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #334155", background: "#1e293b", color: "#e2e8f0", cursor: "pointer", fontSize: 12 }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
              {(["Main Ball (СФ)", "Фланг", "Анти-фланг", "Деф / Пушки"] as const).map(grp => (
                <div key={grp} style={{ background: "#161922", padding: 14, borderRadius: 10, border: "1px solid #2a2f3d" }}>
                  <h3 style={{ margin: "0 0 10px", fontSize: 15, color: "#60a5fa" }}>{grp}</h3>
                  {members.filter(m => m.group === grp).map(m => (
                    <div
                      key={m.id}
                      onClick={(e) => handleMemberClick(e, m)}
                      onContextMenu={(e) => handleContextMenu(e, m.id)}
                      style={{
                        padding: "8px 10px", marginBottom: 6, background: "#1e222d", borderRadius: 6,
                        display: "flex", justifyContent: "space-between", cursor: "pointer"
                      }}
                    >
                      <span><b>{m.name}</b> — {m.cls}</span>
                      <span style={{ color: "#fbbf24" }}>{m.gs} GS</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "classes" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <h3>База класса: короткие связки, неуязы, срезки и морфы</h3>
              <button onClick={() => isEditingClass ? saveClassEdits() : setIsEditingClass(true)} style={btnStyle}>
                {isEditingClass ? "💾 Сохранить в data/classes" : "✏️ Edit (Редактировать)"}
              </button>
            </div>
            {isEditingClass ? (
              <textarea
                value={classJson}
                onChange={e => setClassJson(e.target.value)}
                style={{ width: "100%", height: 500, background: "#0b0d12", color: "#34d399", fontFamily: "monospace", padding: 12, borderRadius: 8 }}
              />
            ) : (
              <pre style={{ background: "#161922", padding: 16, borderRadius: 8, overflowX: "auto", color: "#cbd5e1" }}>
                {classJson}
              </pre>
            )}
          </div>
        )}

        {tab === "siege3d" && (
          <Siege3DMap suspended={isTrayMinimized} />
        )}

        {tab === "gear" && (
          <div style={{ background: "#161922", padding: 16, borderRadius: 10 }}>
            <h3>Гир-планер и импорт с Garmoth</h3>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={garmothUrl} onChange={e => setGarmothUrl(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 6, border: "1px solid #334155", background: "#0f1117", color: "#fff" }} />
              <button onClick={() => open(garmothUrl)} style={btnStyle}>Открыть профиль Garmoth</button>
            </div>
            <p style={{ fontSize: 13, color: "#94a3b8" }}>
              Средний ГС рейда: <b>{Math.round(members.reduce((a, b) => a + b.gs, 0) / members.length)}</b>. Внешние таблицы гильдии и альянса сохраняются локально в папку <code>data/</code>.
            </p>
          </div>
        )}

        {tab === "settings" && (
          <div style={{ background: "#161922", padding: 16, borderRadius: 10, display: "flex", flexDirection: "column", gap: 14 }}>
            <h3>Настройки программы, сервера и веток</h3>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={memeMode} onChange={e => setMemeMode(e.target.checked)} />
              Включить «Рофло-режим» интерфейса и мемные коллы
            </label>
            <div>
              Сервер BDO: {" "}
              <select value={server} onChange={e => setServer(e.target.value)} style={selStyle}>
                <option value="RU">RU (ru.playblackdesert.com)</option>
                <option value="EU">EU / NA (naeu.playblackdesert.com)</option>
              </select>
            </div>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>
              <b>Античит-безопасность:</b> Взаимодействие с <code>BlackDesert64.exe</code> и памятью игры полностью отсутствует. Автозапуск Windows по умолчанию отключён.
            </div>
          </div>
        )}
      </main>

      {ctxMenu && (
        <div style={{
          position: "fixed", top: ctxMenu.y, left: ctxMenu.x, background: "#1e293b",
          border: "1px solid #475569", borderRadius: 8, padding: 8, zIndex: 999, maxHeight: 300, overflowY: "auto"
        }}>
          <div style={{ fontSize: 11, color: "#94a3b8", padding: "2px 8px" }}>Сменить класс (ПКМ):</div>
          {ALL_CLASSES.map(c => (
            <div
              key={c}
              onClick={() => {
                setMembers(prev => prev.map(m => m.id === ctxMenu.memberId ? { ...m, cls: c } : m));
                setCtxMenu(null);
              }}
              style={{ padding: "4px 8px", cursor: "pointer", fontSize: 13, borderRadius: 4 }}
              onMouseEnter={e => (e.currentTarget.style.background = "#334155")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            >
              {c}
            </div>
          ))}
        </div>
      )}

      {diffModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#161922", padding: 20, borderRadius: 10, width: 520, border: "1px solid #334155" }}>
            <h3>Что изменилось (выбери, что применить):</h3>
            {diffModal.items.map((it, i) => (
              <label key={it.id} style={{ display: "flex", gap: 8, marginBottom: 10, fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={it.checked}
                  onChange={() => {
                    const copy = [...diffModal.items];
                    copy[i].checked = !copy[i].checked;
                    setDiffModal({ items: copy });
                  }}
                />
                {it.text}
              </label>
            ))}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 16 }}>
              <button onClick={() => setDiffModal(null)} style={btnStyle}>Применить выбранное</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: "8px 14px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: 600
};
const selStyle: React.CSSProperties = {
  padding: "8px 10px", borderRadius: 6, background: "#1e222d", color: "#fff", border: "1px solid #334155"
};
