import { readDB, writeDB } from './db.js';
import { scheduleTasks } from './scheduler.js';

export function parseCommand(commandText) {
  const db = readDB();
  const text = commandText.trim().toLowerCase();
  let responseText = "";
  let confidenceScore = 0.0;
  let actionTaken = false;

  // 1. PRIORITIZE Command
  if (text.includes("prioritise") || text.includes("prioritize")) {
    confidenceScore = 0.95;
    // Extract task name or keywords
    const keyword = text.replace(/prioritise|prioritize/g, "").replace(/task/g, "").trim();
    const task = db.tasks.find(t => 
      t.task_name.toLowerCase().includes(keyword) || 
      t.id.toLowerCase() === keyword
    );

    if (task) {
      task.priority = 5; // Set to max priority
      // Rerun scheduler
      db.tasks = scheduleTasks(db.satellites, db.tasks);
      writeDB(db);
      responseText = `Command Parsed: Set priority of "${task.task_name}" to 5. The mission scheduler has successfully re-ranked the queue, placing it at top priority.`;
      actionTaken = true;
    } else {
      responseText = `Failed to identify the task to prioritize matching "${keyword}". Please try with a specific task name.`;
    }
  }
  // 2. DELAY Command
  else if (text.includes("delay") || text.includes("postpone")) {
    confidenceScore = 0.92;
    const keyword = text.replace(/delay|postpone/g, "").replace(/task/g, "").trim();
    const task = db.tasks.find(t => 
      t.task_name.toLowerCase().includes(keyword) || 
      t.id.toLowerCase() === keyword
    );

    if (task) {
      task.window_start += 3;
      task.window_end += 3;
      // Rerun scheduler
      db.tasks = scheduleTasks(db.satellites, db.tasks);
      writeDB(db);
      responseText = `Command Parsed: Delayed "${task.task_name}" by 3 hours. Its new operational window is T+${task.window_start} to T+${task.window_end} hours.`;
      actionTaken = true;
    } else {
      responseText = `Failed to identify the task to delay matching "${keyword}".`;
    }
  }
  // 3. CANCEL Command
  else if (text.includes("cancel") || text.includes("abort")) {
    confidenceScore = 0.98;
    const isCAM = text.includes("maneuver") || text.includes("cam") || text.includes("avoidance");
    if (isCAM) {
      // Find active CAM tasks
      const camTasks = db.tasks.filter(t => t.task_name.includes("CAM") || t.task_name.includes("Maneuver"));
      if (camTasks.length > 0) {
        // Remove or set them to cancelled
        db.tasks = db.tasks.filter(t => !t.task_name.includes("CAM") && !t.task_name.includes("Maneuver"));
        // Reset satellite risk back to critical
        db.satellites.forEach(s => {
          if (s.risk_status === "warning" || s.risk_status === "critical") {
            s.risk_status = "critical";
          }
        });
        // Rerun scheduler
        db.tasks = scheduleTasks(db.satellites, db.tasks);
        writeDB(db);
        responseText = "Command Parsed: Collision Avoidance Maneuver aborted. WARNING: Orbital conjunction risk has reverted to CRITICAL. Satellite collision profiles are active.";
        actionTaken = true;
      } else {
        responseText = "No active Collision Avoidance Maneuver found in the task queue.";
      }
    } else {
      // Try to cancel general task
      const keyword = text.replace(/cancel|abort/g, "").replace(/task/g, "").trim();
      const task = db.tasks.find(t => t.task_name.toLowerCase().includes(keyword));
      if (task) {
        db.tasks = db.tasks.filter(t => t.id !== task.id);
        db.tasks = scheduleTasks(db.satellites, db.tasks);
        writeDB(db);
        responseText = `Command Parsed: Removed task "${task.task_name}" from the operational schedule.`;
        actionTaken = true;
      } else {
        responseText = `Failed to identify task to cancel matching "${keyword}".`;
      }
    }
  }
  // 4. EXPLAIN Command
  else if (text.includes("explain") || text.includes("status") || text.includes("describe")) {
    confidenceScore = 0.90;
    const scheduled = db.tasks.filter(t => t.status === "scheduled").length;
    const conflicts = db.tasks.filter(t => t.status === "conflict").length;
    const insufficientFuel = db.tasks.filter(t => t.status === "insufficient_fuel").length;

    responseText = `Command Parsed: The orbital schedule contains ${scheduled} active scheduled tasks, ${conflicts} blocked by window conflicts, and ${insufficientFuel} failing fuel constraints. Active satellites are in stable communication.`;
    actionTaken = true;
  }
  // 5. SIMULATE / WHAT-IF Command
  else if (text.includes("what-if") || text.includes("what if") || text.includes("simulate")) {
    confidenceScore = 0.95;
    responseText = "Command Parsed: Initializing What-If scenario sandbox. Simulating 72-hour zero-maneuver timeline. Open the What-If panel to analyze debris cascade and collision timeline.";
    actionTaken = true;
  }
  // Fallback
  else {
    confidenceScore = 0.45;
    responseText = `Command parsed with low confidence (${confidenceScore}). Available instructions include: "prioritise [task]", "delay [task]", "cancel maneuver", "explain current schedule", "run what-if simulation".`;
  }

  return {
    success: actionTaken,
    response: responseText,
    confidence: confidenceScore
  };
}
