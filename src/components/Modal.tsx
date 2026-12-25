"use client";
// Ventana de vidrio para configuración, teclas, etc. (fuera del escenario, en tamaño normal).
// El título queda fijo arriba; solo se desplaza el contenido, con la barra fina de vidrio (globals.css).
export function Modal({ titulo, cerrar, children, ancho = 440 }: { titulo: string; cerrar: () => void; children: React.ReactNode; ancho?: number }) {
  return (
    <div role="dialog" aria-modal aria-label={titulo} onClick={cerrar} style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(5,6,26,.6)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", padding: 16 }}>
      <div
        className="vidrio aparece"
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: ancho, maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden", boxSizing: "border-box", padding: "28px 10px 28px 28px", borderRadius: 28, color: "var(--texto)", background: "linear-gradient(180deg, rgba(30,34,90,.92), rgba(18,14,60,.94))" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, gap: 12, paddingRight: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: "-.02em" }}>{titulo}</h2>
          <button className="boton" onClick={cerrar} aria-label="Cerrar" style={{ width: 44, padding: 0 }}>
            ✕
          </button>
        </div>
        <div style={{ minHeight: 0, overflowY: "auto", paddingRight: 12 }}>
          {children}
        </div>
      </div>
    </div>
  );
}
