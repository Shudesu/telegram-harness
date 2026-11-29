import type { CSSProperties } from "react";

export const fieldStyle: CSSProperties = { display: "block", width: "100%", marginTop: 4, padding: 8, border: "1px solid #cfc6b8", background: "#fff", font: "inherit", boxSizing: "border-box" };
export const buttonStyle: CSSProperties = { background: "#1c1915", color: "#f4f1ea", border: "1px solid #1c1915", padding: "10px 16px", font: "inherit", cursor: "pointer" };
export const ghostButtonStyle: CSSProperties = { ...buttonStyle, background: "#fff", color: "#1c1915" };
export const cardStyle: CSSProperties = { background: "#fff", border: "1px solid #e2dacd", padding: 12, marginBottom: 10 };
export const toneColor = { neutral: "#6b6357", ok: "#1d6b3a", warn: "#a1341f" } as const;
