// Greedy Constraint-Satisfaction Scheduler

/**
 * Re-ranks and schedules tasks for a list of satellites
 * @param {Array} satellites - List of satellite objects
 * @param {Array} tasks - List of task objects
 * @returns {Array} Updated list of tasks
 */
export function scheduleTasks(satellites, tasks) {
  // Map satellites by ID for quick fuel lookups
  const satMap = new Map(satellites.map(s => [s.id, s]));
  
  // Group tasks by satellite
  const satTasks = {};
  satellites.forEach(s => {
    satTasks[s.id] = [];
  });

  tasks.forEach(t => {
    if (satTasks[t.satellite_id]) {
      satTasks[t.satellite_id].push(t);
    }
  });

  const updatedTasks = [];

  // Helper to check interval overlap
  const overlaps = (start1, end1, start2, end2) => {
    return Math.max(start1, start2) < Math.min(end1, end2);
  };

  // Run greedy scheduler for each satellite
  for (const satId of Object.keys(satTasks)) {
    const satellite = satMap.get(satId);
    const tasksForSat = satTasks[satId];

    // Sort tasks:
    // 1. CAM / Collision avoidance tasks (priority 10) first
    // 2. High priority (5 down to 1)
    // 3. Earliest start window
    tasksForSat.sort((a, b) => {
      const pA = a.task_name.includes("Maneuver") || a.task_name.includes("CAM") ? 10 : a.priority;
      const pB = b.task_name.includes("Maneuver") || b.task_name.includes("CAM") ? 10 : b.priority;
      if (pA !== pB) return pB - pA;
      return a.window_start - b.window_start;
    });

    let fuelUsed = 0;
    const scheduledWindows = []; // Array of { start, end }

    for (const task of tasksForSat) {
      const isCAM = task.task_name.includes("Maneuver") || task.task_name.includes("CAM");
      const currentPriority = isCAM ? 10 : task.priority;

      // 1. Fuel Constraint Check
      const remainingFuel = satellite.fuel_budget - fuelUsed;
      if (task.fuel_cost > remainingFuel) {
        task.status = "insufficient_fuel";
        updatedTasks.push(task);
        continue;
      }

      // 2. Time Window Overlap Check
      let conflictFound = false;
      for (const window of scheduledWindows) {
        if (overlaps(task.window_start, task.window_end, window.start, window.end)) {
          conflictFound = true;
          break;
        }
      }

      if (conflictFound) {
        // If it's a conflict, science tasks are rejected
        task.status = "conflict";
      } else {
        // Schedule the task
        task.status = "scheduled";
        scheduledWindows.push({ start: task.window_start, end: task.window_end });
        fuelUsed += task.fuel_cost;
      }

      updatedTasks.push(task);
    }
  }

  return updatedTasks;
}
