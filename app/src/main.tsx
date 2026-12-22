import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { bootstrapDesktopBackend, isTauriRuntime } from "./services/backendBootstrap";

function DesktopRoot() {
  const [status, setStatus] = useState<"booting" | "ready" | "timeout">(() =>
    isTauriRuntime() ? "booting" : "ready"
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    setStatus("booting");
    void bootstrapDesktopBackend(20_000).then((res) => {
      if (!active) return;
      setStatus(res.ready ? "ready" : "timeout");
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  if (status === "booting") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "14px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          background: "#F6F3EC",
          color: "#1F2933",
          padding: "24px",
          textAlign: "center"
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 12,
            background: "#C84B31",
            color: "#FFF",
            display: "grid",
            placeItems: "center",
            fontSize: "1.5rem",
            fontWeight: 800
          }}
        >
          日
        </div>
        <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Đang khởi động NihongoAI...</h1>
        <p style={{ margin: 0, color: "#52606D", fontSize: "0.95rem" }}>
          Đang kết nối máy chủ cục bộ (Spring Boot + SQLite)
        </p>
      </div>
    );
  }

  if (status === "timeout") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "14px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          background: "#F6F3EC",
          color: "#1F2933",
          padding: "24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Không thể kết nối Backend cục bộ</h1>
        <p style={{ margin: 0, color: "#52606D", maxWidth: 440, fontSize: "0.95rem" }}>
          Vui lòng kiểm tra Java 17+ đã được cài đặt hoặc thử kết nối lại. Bạn vẫn có thể mở ứng dụng ở chế độ ngoại tuyến.
        </p>
        <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: "none",
              background: "#2D6A4F",
              color: "#FFF",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Thử kết nối lại
          </button>
          <button
            type="button"
            onClick={() => setStatus("ready")}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: "1px solid #CBD2D9",
              background: "#FFF",
              color: "#1F2933",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Tiếp tục ngoại tuyến
          </button>
        </div>
      </div>
    );
  }

  return <App />;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <DesktopRoot />
  </React.StrictMode>
);
