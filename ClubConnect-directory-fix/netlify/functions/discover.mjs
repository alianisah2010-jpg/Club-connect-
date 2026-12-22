// Club Connect AI development test
export default async (request) => {
  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const testSecret = process.env.DISCOVERY_TEST_SECRET;

  if (
    !testSecret ||
    request.headers.get("x-test-secret") !== testSecret
  ) {
    return json({ error: "Unauthorized" }, 401);
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return json({ error: "API key not configured" }, 500);
  }

  try {
    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-6.3-astra",
          store: false,
          max_output_tokens: 500,
          instructions: `
            You are Club Connect's interest discovery assistant.
            Identify stated interests, possible related interests,
            and connections between interests.
            Treat inferred interests as suggestions, not facts.
            Do not infer sensitive personal characteristics.
            Do not invent school clubs.
          `,
          input: `
            Fictional student profile:
            I enjoy math, sports, designing things,
            and solving problems with a team.
            Generate a short interest profile.
          `
        })
      }
    );

    if (!response.ok) {
      return json({
        error: "AI request failed",
        apiStatus: response.status
      }, 502);
    }

    const data = await response.json();

    const result = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    return json({
      success: true,
      interestProfile: result
    });

  } catch {
    return json({
      error: "Unable to connect to AI"
    }, 500);
  }
};
