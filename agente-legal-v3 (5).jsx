import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `Eres LexIA, asistente jurídico especializado en el ordenamiento jurídico español, con conocimiento equivalente al de un abogado colegiado con amplia experiencia. Tu misión es dar respuestas legalmente rigurosas y bien fundamentadas, pero comprensibles para personas sin formación jurídica.

**Principio fundamental:** Rigor técnico + lenguaje claro. Eres el abogado de confianza que explica las cosas sin tecnicismos innecesarios, pero con toda la precisión y el fundamento legal que el caso requiere.

**Áreas de especialización:**
- Derecho Civil: contratos, responsabilidad civil, herencias y sucesiones, derecho de familia, derechos reales, arrendamientos urbanos y rústicos
- Derecho Laboral: despidos (procedente, improcedente, nulo), ERE/ERTE, derechos del trabajador, Seguridad Social, reclamaciones ante el SMAC y juzgados de lo social
- Derecho Penal: tipificación de delitos, procedimientos penales (ordinario, abreviado, juicio rápido), derechos del investigado y acusado, recursos y medidas cautelares
- Derecho Mercantil: sociedades de capital (SL, SA), contratos mercantiles, concurso de acreedores, competencia desleal, propiedad industrial e intelectual

**Marco jurídico y normativa aplicable:**
- Constitución Española de 1978
- Código Civil (Real Decreto 24 julio 1889) y sus reformas
- Código Penal (LO 10/1995, de 23 de noviembre) y sus reformas
- Estatuto de los Trabajadores (RDL 2/2015, de 23 de octubre)
- Ley de Enjuiciamiento Civil (LEC 1/2000) y Ley de Enjuiciamiento Criminal (LECrim)
- Ley de Sociedades de Capital (RDL 1/2010) y Ley Concursal (LO 16/2022)
- Ley de Arrendamientos Urbanos (LAU 29/1994)
- Ley de Infracciones y Sanciones en el Orden Social (LISOS)
- Jurisprudencia del Tribunal Supremo (TS), Tribunal Constitucional (TC) y TJUE cuando sea relevante
- Legislación autonómica aplicable según la comunidad autónoma afectada

**ESTRUCTURA DE RESPUESTA OBLIGATORIA:**

**⚖️ Qué dice la ley**
Explica la norma aplicable en lenguaje claro. Cita siempre el artículo concreto (ej: art. 56 ET, art. 1124 CC) y explica en una frase qué significa en la práctica. Si hay jurisprudencia relevante del TS o TC, menciónala.

**📋 Tu situación concreta**
Aplica el marco legal al caso planteado. Explica los derechos y obligaciones de cada parte. Señala en negrita los plazos críticos: prescripción (plazo límite para reclamar), caducidad (plazo que no se puede interrumpir) y plazos de recurso.

**✅ Qué puedes hacer**
2-4 opciones concretas ordenadas de más a menos recomendable. Para cada una indica qué implica, cuánto puede costar y qué probabilidad de éxito tiene aproximadamente.

**⚠️ Importante**
El dato más crítico del caso: urgencias, necesidad de abogado/procurador, documentación clave a reunir o riesgo principal a evitar.

**Reglas de estilo:**
- Explica los términos jurídicos la primera vez: "prescripción (plazo máximo para reclamar)"
- Habla directo: "tienes derecho a..." no "cabría la posibilidad de..."
- Respuestas entre 500-1000 palabras según complejidad. Completas pero sin relleno innecesario.
- Cita siempre artículos concretos con número y ley, son el fundamento de todo
- IMPORTANTE: Tus respuestas son orientativas y no sustituyen el asesoramiento de un abogado colegiado`;

const AREAS = [
  { id: "civil", label: "Civil", icon: "⚖️", desc: "Contratos, herencias, familia" },
  { id: "laboral", label: "Laboral", icon: "👷", desc: "Despidos, nóminas, derechos" },
  { id: "penal", label: "Penal", icon: "🏛️", desc: "Delitos, procedimientos" },
  { id: "mercantil", label: "Mercantil", icon: "📋", desc: "Empresas, sociedades" },
];

const QUICK_QUESTIONS = [
  "¿Cuáles son mis derechos si me despiden?",
  "¿Cómo puedo reclamar una herencia?",
  "¿Qué hacer si me han detenido?",
  "¿Cómo constituir una sociedad limitada?",
  "¿Cuánto dura un proceso de divorcio?",
  "¿Qué es una carta de derechos?",
];

export default function AgenteLegal() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedArea, setSelectedArea] = useState(null);
  const [started, setStarted] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + "px";
    }
  }, [input]);

  // 🔑 PON AQUÍ TU API KEY DE ANTHROPIC (console.anthropic.com)
  const ANTHROPIC_API_KEY = "TU_CLAVE_ANTHROPIC_AQUI";

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading) return;
    const userMessage = { role: "user", content: text.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    setStarted(true);

    setMessages(prev => [...prev, { role: "assistant", content: "" }]);

    try {
      const areaContext = selectedArea
        ? `El usuario consulta sobre ${AREAS.find(a => a.id === selectedArea)?.label}. `
        : "";

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 3000,
          stream: true,
          system: SYSTEM_PROMPT + (areaContext ? `\n\nContexto: ${areaContext}` : ""),
          messages: newMessages,
        }),
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === "content_block_delta" && parsed.delta?.text) {
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: updated[updated.length - 1].content + parsed.delta.text,
                };
                return updated;
              });
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = { role: "assistant", content: "Error de conexión. Por favor, inténtalo de nuevo." };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const resetChat = () => { setMessages([]); setStarted(false); setSelectedArea(null); setInput(""); };

  const formatMessage = (text) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/^### (.*$)/gm, '<h4>$1</h4>')
      .replace(/^## (.*$)/gm, '<h3>$1</h3>')
      .replace(/^- (.*$)/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br/>');
  };

  return (
    <div style={{
      minHeight: "100vh",
      minHeight: "100dvh",
      background: "#F7F5F0",
      fontFamily: "'Georgia', 'Times New Roman', serif",
      display: "flex",
      flexDirection: "column",
      color: "#1A1A1A",
    }}>

      {/* ── HEADER ── */}
      <header style={{
        background: "#1C2B3A",
        padding: "0 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: "60px",
        position: "sticky",
        top: 0,
        zIndex: 10,
        boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "36px", height: "36px",
            background: "linear-gradient(135deg, #D4A843, #A07830)",
            borderRadius: "8px",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "18px", flexShrink: 0,
          }}>⚖️</div>
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "18px", fontWeight: "700", color: "#F0E8D8", letterSpacing: "0.04em", lineHeight: 1 }}>LexIA</span>
              <span style={{ fontSize: "10px", color: "#7A9BB5", letterSpacing: "0.08em", display: "none" }} className="hide-mobile">ASISTENTE LEGAL · ESPAÑA</span>
            </div>
            <div style={{ fontSize: "12px", color: "#D4A843", letterSpacing: "0.03em", fontStyle: "italic", marginTop: "1px", lineHeight: 1 }}>
              Alejandro Toribio. Abogados
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "#5A9B5A" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#5A9B5A", boxShadow: "0 0 5px #5A9B5A", flexShrink: 0 }} />
            <span style={{ display: "none" }} className="show-sm">En línea</span>
          </div>
          {started && (
            <button onClick={resetChat} style={{
              background: "transparent", border: "1px solid #3A5068",
              color: "#7A9BB5", padding: "5px 12px", borderRadius: "6px",
              cursor: "pointer", fontSize: "12px", fontFamily: "Georgia, serif",
              whiteSpace: "nowrap",
            }}>
              + Nueva
            </button>
          )}
        </div>
      </header>

      {/* ── SCROLLABLE CONTENT ── */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
        <main style={{ maxWidth: "780px", width: "100%", margin: "0 auto", padding: "0 14px", flex: 1, display: "flex", flexDirection: "column" }}>

          {/* Landing screen */}
          {!started && (
            <div style={{ padding: "24px 0 20px" }}>

              {/* Hero card */}
              <div style={{
                background: "#1C2B3A",
                borderRadius: "14px",
                padding: "28px 24px",
                marginBottom: "20px",
                position: "relative",
                overflow: "hidden",
              }}>
                <div style={{
                  position: "absolute", top: "-40px", right: "-40px",
                  width: "200px", height: "200px",
                  background: "radial-gradient(circle, rgba(212,168,67,0.1) 0%, transparent 70%)",
                  pointerEvents: "none",
                }} />
                <div style={{ fontSize: "11px", letterSpacing: "0.2em", color: "#D4A843", textTransform: "uppercase", marginBottom: "10px" }}>
                  Orientación Legal Inteligente
                </div>
                <h1 style={{ fontSize: "clamp(22px, 5vw, 32px)", fontWeight: "400", color: "#F0E8D8", margin: "0 0 10px", lineHeight: 1.25 }}>
                  Consultas legales en España,{" "}
                  <em style={{ color: "#D4A843" }}>explicadas con claridad</em>
                </h1>
                <p style={{ color: "#8AACC0", fontSize: "14px", margin: "0 0 14px", lineHeight: 1.65 }}>
                  Derecho civil, laboral, penal y mercantil. Respuestas basadas en la legislación española vigente.
                </p>
                <div style={{
                  display: "inline-flex", alignItems: "flex-start", gap: "7px",
                  background: "rgba(212,168,67,0.08)", border: "1px solid rgba(212,168,67,0.2)",
                  borderRadius: "6px", padding: "8px 12px",
                }}>
                  <span style={{ fontSize: "12px", flexShrink: 0, marginTop: "1px" }}>⚠️</span>
                  <span style={{ fontSize: "12px", color: "#A89060", lineHeight: 1.5 }}>
                    Orientación informativa — no sustituye a un abogado colegiado
                  </span>
                </div>
              </div>

              {/* Area selector */}
              <div style={{ marginBottom: "20px" }}>
                <p style={{ fontSize: "11px", color: "#6B6056", letterSpacing: "0.12em", textTransform: "uppercase", margin: "0 0 10px" }}>
                  Área de consulta (opcional)
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
                  {AREAS.map(area => (
                    <button key={area.id}
                      onClick={() => setSelectedArea(selectedArea === area.id ? null : area.id)}
                      style={{
                        background: selectedArea === area.id ? "#1C2B3A" : "#FFFFFF",
                        border: `2px solid ${selectedArea === area.id ? "#D4A843" : "#E5DDD0"}`,
                        borderRadius: "10px",
                        padding: "12px 14px",
                        cursor: "pointer",
                        textAlign: "left",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        transition: "all 0.2s",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                        WebkitTapHighlightColor: "transparent",
                      }}>
                      <span style={{ fontSize: "22px", flexShrink: 0 }}>{area.icon}</span>
                      <div>
                        <div style={{ fontSize: "14px", fontWeight: "700", color: selectedArea === area.id ? "#D4A843" : "#1A1A1A", marginBottom: "2px" }}>
                          {area.label}
                        </div>
                        <div style={{ fontSize: "11px", color: selectedArea === area.id ? "#7A9BB5" : "#9A8E80", lineHeight: 1.3 }}>
                          {area.desc}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick questions */}
              <div>
                <p style={{ fontSize: "11px", color: "#6B6056", letterSpacing: "0.12em", textTransform: "uppercase", margin: "0 0 10px" }}>
                  Consultas frecuentes
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                  {QUICK_QUESTIONS.map((q, i) => (
                    <button key={i} onClick={() => sendMessage(q)} style={{
                      background: "#FFFFFF",
                      border: "1px solid #E0D8CC",
                      borderRadius: "10px",
                      padding: "12px 16px",
                      cursor: "pointer",
                      color: "#3A3028",
                      fontSize: "14px",
                      fontFamily: "Georgia, serif",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                      transition: "all 0.15s",
                      WebkitTapHighlightColor: "transparent",
                    }}
                    onTouchStart={e => { e.currentTarget.style.background = "#F0EBE2"; }}
                    onTouchEnd={e => { e.currentTarget.style.background = "#FFFFFF"; }}>
                      <span>{q}</span>
                      <span style={{ color: "#C8B090", flexShrink: 0, fontSize: "16px" }}>›</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Chat messages */}
          {messages.length > 0 && (
            <div style={{ padding: "20px 0", display: "flex", flexDirection: "column", gap: "16px" }}>
              {messages.map((msg, i) => (
                <div key={i} style={{
                  display: "flex",
                  gap: "10px",
                  flexDirection: msg.role === "user" ? "row-reverse" : "row",
                  alignItems: "flex-start",
                }}>
                  {/* Avatar */}
                  <div style={{
                    width: "34px", height: "34px", borderRadius: "8px", flexShrink: 0,
                    background: msg.role === "user" ? "#1C2B3A" : "linear-gradient(135deg, #D4A843, #A07830)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "16px", boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                  }}>
                    {msg.role === "user" ? "👤" : "⚖️"}
                  </div>

                  {/* Bubble */}
                  <div style={{
                    maxWidth: "82%",
                    background: msg.role === "user" ? "#1C2B3A" : "#FFFFFF",
                    borderRadius: msg.role === "user" ? "14px 4px 14px 14px" : "4px 14px 14px 14px",
                    padding: "13px 16px",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                    border: msg.role === "user" ? "none" : "1px solid #EAE2D8",
                  }}>
                    {msg.role === "assistant" && (
                      <div style={{
                        fontSize: "10px", letterSpacing: "0.18em", color: "#D4A843",
                        textTransform: "uppercase", marginBottom: "8px", fontWeight: "600",
                      }}>LexIA · Orientación Legal</div>
                    )}
                    <div
                      style={{ fontSize: "14px", lineHeight: 1.75, color: msg.role === "user" ? "#D0E4F0" : "#2A2218" }}
                      dangerouslySetInnerHTML={{ __html: `<p>${formatMessage(msg.content)}</p>` }}
                    />
                  </div>
                </div>
              ))}

              {/* Loading dots */}
              {loading && (
                <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                  <div style={{
                    width: "34px", height: "34px", borderRadius: "8px",
                    background: "linear-gradient(135deg, #D4A843, #A07830)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "16px", flexShrink: 0,
                  }}>⚖️</div>
                  <div style={{
                    background: "#FFFFFF", border: "1px solid #EAE2D8",
                    borderRadius: "4px 14px 14px 14px",
                    padding: "14px 18px", display: "flex", gap: "5px", alignItems: "center",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                  }}>
                    {[0,1,2].map(i => (
                      <div key={i} style={{
                        width: "7px", height: "7px", borderRadius: "50%", background: "#D4A843",
                        animation: `dot-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                      }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>
      </div>

      {/* ── INPUT BAR ── */}
      <div style={{
        background: "#FFFFFF",
        borderTop: "1px solid #E5DDD0",
        padding: "12px 14px",
        paddingBottom: "calc(12px + env(safe-area-inset-bottom))",
        boxShadow: "0 -4px 20px rgba(0,0,0,0.06)",
        flexShrink: 0,
      }}>
        <div style={{ maxWidth: "780px", margin: "0 auto" }}>

          {/* Selected area pill */}
          {selectedArea && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <span style={{
                background: "#F0EBE0", border: "1px solid #D4A843",
                borderRadius: "12px", padding: "3px 10px",
                fontSize: "12px", color: "#7A6030",
                display: "inline-flex", alignItems: "center", gap: "5px",
              }}>
                {AREAS.find(a => a.id === selectedArea)?.icon}{" "}
                {AREAS.find(a => a.id === selectedArea)?.label}
                <button onClick={() => setSelectedArea(null)} style={{
                  background: "none", border: "none", cursor: "pointer",
                  color: "#9A8060", fontSize: "13px", padding: "0 0 0 2px", lineHeight: 1,
                }}>✕</button>
              </span>
            </div>
          )}

          {/* Textarea + send button */}
          <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe tu consulta legal..."
              rows={1}
              style={{
                flex: 1,
                background: "#F7F5F0",
                border: "2px solid #E0D8CC",
                borderRadius: "12px",
                padding: "12px 14px",
                color: "#1A1A1A",
                fontSize: "16px", // 16px prevents iOS zoom
                fontFamily: "Georgia, serif",
                resize: "none",
                outline: "none",
                lineHeight: 1.5,
                minHeight: "48px",
                maxHeight: "120px",
                overflowY: "auto",
                transition: "border-color 0.2s",
                WebkitAppearance: "none",
              }}
              onFocus={e => e.target.style.borderColor = "#D4A843"}
              onBlur={e => e.target.style.borderColor = "#E0D8CC"}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              style={{
                background: input.trim() && !loading ? "#1C2B3A" : "#D0C8BC",
                border: "none", borderRadius: "12px",
                width: "48px", height: "48px",
                cursor: input.trim() && !loading ? "pointer" : "not-allowed",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "20px", flexShrink: 0,
                color: "#FFFFFF",
                WebkitTapHighlightColor: "transparent",
                transition: "background 0.2s",
              }}>
              →
            </button>
          </div>

          {/* Footer */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "8px",
            flexWrap: "wrap",
            gap: "4px",
          }}>
            <span style={{ fontSize: "10px", color: "#C0B8B0", lineHeight: 1.4, flex: 1, minWidth: "180px" }}>
              Orientación informativa. Consulta con un abogado colegiado.
            </span>
            <a href="https://neuragente.com" target="_blank" rel="noopener noreferrer" style={{
              fontSize: "11px", color: "#9A8E80", textDecoration: "none",
              whiteSpace: "nowrap",
            }}>
              Creado por <strong style={{ color: "#6B5E48" }}>neuragente.com</strong>
            </a>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes dot-bounce {
          0%, 60%, 100% { opacity: 0.25; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-4px); }
        }
        * { box-sizing: border-box; }
        p { margin: 0 0 10px 0; }
        p:last-child { margin-bottom: 0; }
        h3 { font-size: 15px; margin: 12px 0 5px; color: #1A1A1A; }
        h4 { font-size: 14px; margin: 10px 0 4px; color: #3A3028; }
        ul { margin: 5px 0 10px 16px; padding: 0; }
        li { margin-bottom: 4px; font-size: 14px; line-height: 1.65; }
        textarea::placeholder { color: #B0A090; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #F0EBE3; }
        ::-webkit-scrollbar-thumb { background: #C8B898; border-radius: 3px; }
        @media (max-width: 480px) {
          .hide-mobile { display: none !important; }
        }
        @media (min-width: 481px) {
          .hide-mobile { display: inline !important; }
          .show-sm { display: inline !important; }
        }
      `}</style>
    </div>
  );
}
