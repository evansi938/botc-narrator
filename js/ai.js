export async function generateNarration(state, eventSummary) {
  const apiKey = localStorage.getItem("botc_gemini_key");
  if (!apiKey || state.mode !== "AI") return null;

  const editionName = state.editionName || "Trouble Brewing";
  const prompt = `You are a witty, atmospheric Blood on the Clocktower Storyteller for ${editionName}.
In 2 concise sentences (no spoilers of secret roles), narrate this moment for the town square:
Day: ${state.dayNumber}
Phase: ${state.phase}
Event: ${eventSummary}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch (err) {
    console.warn("AI narration failed, falling back to coded text.", err);
    return null;
  }
}