import { readDB } from './db.js';

/**
 * Runs a simulated debate or calls OpenAI if configured
 */
export async function runDebate(conjunction, affectedTasks = []) {
  const db = readDB();
  const satA = db.satellites.find(s => s.id === conjunction.satellite_a);
  const satB = db.satellites.find(s => s.id === conjunction.satellite_b);

  if (!satA || !satB) {
    throw new Error("Satellites in conjunction not found");
  }

  // Check if we should call OpenAI / external API
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      return await callOpenAIDebate(apiKey, satA, satB, conjunction, affectedTasks);
    } catch (err) {
      console.error("OpenAI API call failed, falling back to local simulation:", err);
    }
  }

  // Local rich simulation fallback
  return generateDeterministicDebate(satA, satB, conjunction, affectedTasks);
}

/**
 * Formats a local rule-based simulation of the debate
 */
function generateDeterministicDebate(satA, satB, conjunction, affectedTasks) {
  const probPercent = (conjunction.probability * 100).toFixed(4);
  const affectedTasksStr = affectedTasks.length > 0
    ? affectedTasks.map(t => `"${t.task_name}" (Priority ${t.priority})`).join(", ")
    : "None";

  const agentA = `As the Fuel Conservative Agent, I strongly advise caution before burning delta-V. ${satA.name} has a remaining fuel budget of ${satA.fuel_budget.toFixed(1)} m/s, while ${satB.name} stands at ${satB.fuel_budget.toFixed(1)} m/s. A Collision Avoidance Maneuver (CAM) will consume roughly 20-30 m/s. This represents a significant depletion of our orbital lifetime. Given that the closest approach distance is ${conjunction.distance_km.toFixed(2)} km and the collision probability is only ${probPercent}% (which falls near the standard caution threshold), we should hold off on a burn. A simple passive attitude change to reduce the drag cross-section might suffice.`;

  const agentB = `As the Risk Averse Agent, I must strongly disagree. A collision probability of ${probPercent}% at a close approach of ${conjunction.distance_km.toFixed(2)} km is unacceptable for high-value spacecraft. A collision between ${satA.name} and ${satB.name} would create a massive debris cascade in Low Earth Orbit, generating thousands of trackable fragments that will threaten the ISS and other constellation nodes for decades. We cannot play Russian roulette with orbital safety. I advocate for an immediate, active 25 m/s radial burn for ${satA.name} to push the closest approach distance well beyond the 100 km safety corridor.`;

  const agentC = `Representing Mission Operations, we must highlight the operational impact. The time of closest approach is scheduled at T+${(conjunction.timeOffsetSeconds / 3600).toFixed(1)} hours. The following critical tasks will be directly impacted or aborted due to telemetry blackout and orbital shift: ${affectedTasksStr}. Specifically, the high-priority science payloads and ground communication locks are irreplaceable. If we execute a CAM, the satellite's pointing vector will be diverted, and we will lose alignment. If we must maneuver, we should optimize the burn vector to occur *after* the primary science window or minimize the orbital plane change to allow rapid recovery of the attitude control systems.`;

  // Judge combines the inputs and gives a verdict
  let judgeVerdict = "";
  let confidenceScore = 0.85;

  if (conjunction.urgency === "critical" || conjunction.probability > 0.005) {
    judgeVerdict = `DECISION: EXECUTE CRITICAL CAM. The collision probability of ${probPercent}% and proximity of ${conjunction.distance_km.toFixed(2)} km pose an existential threat to both platforms. We will execute an active 25 m/s delta-V CAM burn using ${satA.name} at T-2.5 hours. To minimize mission impact, ${satA.name}'s science tasks (${affectedTasksStr}) will be delayed by 4 hours. Fuel budget for ${satA.name} will decrease to ${(satA.fuel_budget - 25.0).toFixed(1)} m/s. Orbit paths are being recomputed now.`;
    confidenceScore = 0.94;
  } else if (conjunction.urgency === "high_risk" || conjunction.probability > 0.001) {
    judgeVerdict = `DECISION: EXECUTE OPTIMIZED CAM. Risk is elevated. We will perform a micro-burn of 12 m/s on ${satA.name} at T-3 hours. This increases the closest approach distance to 125 km while preserving fuel and causing only a temporary 1-hour delay to scheduled tasks. Remaining fuel for ${satA.name} will stand at ${(satA.fuel_budget - 12.0).toFixed(1)} m/s.`;
    confidenceScore = 0.88;
  } else {
    judgeVerdict = `DECISION: STAND DOWN / MONITOR. Collision probability (${probPercent}%) is low and distance (${conjunction.distance_km.toFixed(2)} km) is outside the critical 5km sphere. We will not execute a CAM. Science task schedules remain active. We will continue monitoring TLE propagation updates on every orbit pass.`;
    confidenceScore = 0.75;
  }

  return {
    id: "debate-" + Date.now(),
    conjunction_id: conjunction.id,
    agent_a_response: agentA,
    agent_b_response: agentB,
    agent_c_response: agentC,
    judge_verdict: judgeVerdict,
    confidence_score: confidenceScore
  };
}

/**
 * Real OpenAI GPT-4 API implementation
 */
async function callOpenAIDebate(apiKey, satA, satB, conjunction, affectedTasks) {
  const prompt = `You are a group of aerospace AI systems analyzing an orbital conjunction event:
Satellite A: ${satA.name} (NORAD #${satA.norad_id}, Fuel: ${satA.fuel_budget} m/s)
Satellite B: ${satB.name} (NORAD #${satB.norad_id}, Fuel: ${satB.fuel_budget} m/s)
Conjunction Details: Distance: ${conjunction.distance_km.toFixed(2)} km, Probability: ${conjunction.probability}, Time Offset: ${(conjunction.timeOffsetSeconds / 3600).toFixed(1)} hours.
Affected Tasks during this period: ${affectedTasks.map(t => `${t.task_name} (Priority ${t.priority})`).join(", ") || "None"}

Please generate responses for three agents:
- Agent A (Fuel Conservative): Advocates for saving fuel and minimal burns.
- Agent B (Risk Averse): Advocates for safety first, active burns to reduce collision risk to zero.
- Agent C (Mission First): Advocates for keeping the science tasks active, minimizing task disruption.
- Judge (Mission Director): Issues the final verdict, describing a clear action (whether to burn, how much fuel to use, and which tasks to delay).

Format your output as a JSON object with keys:
"agent_a_response", "agent_b_response", "agent_c_response", "judge_verdict", "confidence_score" (number between 0 and 1). Do not include markdown codeblocks around the JSON.`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4-turbo",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.statusText}`);
  }

  const json = await response.json();
  const debateData = JSON.parse(json.choices[0].message.content);
  return {
    id: "debate-" + Date.now(),
    conjunction_id: conjunction.id,
    ...debateData
  };
}
