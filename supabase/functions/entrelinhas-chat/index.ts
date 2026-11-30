// The Django server authenticates the student or teacher before calling this function.
Deno.serve(async (req) => {
  const respond = (status: number, body: object) => Response.json(body, { status });
  if (req.method !== "POST") return respond(405, { error: "Método inválido." });
  // Only the verifier is deployed. Django keeps the random bearer token in its private environment.
  const bearer = req.headers.get("Authorization") || "";
  if (!bearer.startsWith("Bearer ") || bearer.length > 256) return respond(403, { error: "Acesso negado." });
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bearer.slice(7)));
  const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  if (digest !== "3ac08b796a6032d5a11b9f20d08830e2bd8fb2b6dc73f171c013673a4ec37a0f") {
    return respond(403, { error: "Acesso negado." });
  }
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return respond(503, { error: "Gemini indisponível." });
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.1-flash-lite";
  try {
    const { contents } = await req.json();
    if (!Array.isArray(contents) || !contents.length || contents.length > 13) {
      return respond(400, { error: "Conversa inválida." });
    }
    const generate = (name: string) => fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(name) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Você é o assistente de estudos do Entrelinhas para jovens e adultos da EJA. Responda em português do Brasil, com linguagem clara e respeitosa. Ajude a compreender leituras e a desenvolver a escrita com exemplos e perguntas. Você só tem acesso às mensagens desta conversa." }] },
          contents,
          generationConfig: { maxOutputTokens: 2048 },
        }),
      },
    );
    let upstream = await generate(model);
    if (upstream.status === 404 && !Deno.env.get("GEMINI_MODEL")) {
      const catalog = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
        headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(6000),
      });
      if (catalog.ok) {
        const models: { name: string; supportedGenerationMethods?: string[] }[] = (await catalog.json()).models ?? [];
        const names = models.filter(m => m.supportedGenerationMethods?.includes("generateContent"))
          .map(m => m.name.replace(/^models\//, ""))
          .filter(name => /^gemini-[0-9.]+-flash(-lite)?$/.test(name)).sort().reverse();
        if (names.length) upstream = await generate(names.find(name => name.endsWith("-flash-lite")) ?? names[0]);
      }
    }
    if (!upstream.ok) {
      const detail = (await upstream.json().catch(() => ({}))).error;
      const reason = detail?.details?.find((item: {reason?: string}) => item.reason)?.reason;
      return respond(upstream.status === 429 ? 429 : 502, {
        error: "Gemini indisponível.", upstreamStatus: upstream.status,
        reason: typeof reason === "string" ? reason.slice(0, 90) : detail?.status,
      });
    }
    const data = await upstream.json();
    const answer = data.candidates?.[0]?.content?.parts
      ?.filter((part: { thought?: boolean; text?: string }) => !part.thought && typeof part.text === "string")
      .map((part: { text: string }) => part.text).join("").trim();
    if (!answer) return respond(422, { error: "Reformule a pergunta." });
    return respond(200, { answer });
  } catch {
    return respond(502, { error: "Não foi possível obter a resposta." });
  }
});
