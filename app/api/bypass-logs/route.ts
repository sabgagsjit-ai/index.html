export async function GET() {
  try {
    // Return stored bypass logs from memory (will reset on server restart)
    return Response.json({ logs: global.bypassLogs || [] })
  } catch (error) {
    console.error("[v0] Failed to fetch bypass logs:", error)
    return Response.json({ logs: [] })
  }
}

export async function POST(request: Request) {
  try {
    const logEntry = await request.json()

    // Initialize global bypass logs if not exists
    if (!global.bypassLogs) {
      global.bypassLogs = []
    }

    // Add new log entry at the beginning (most recent first)
    global.bypassLogs.unshift(logEntry)

    // Keep only the last 10 entries
    if (global.bypassLogs.length > 10) {
      global.bypassLogs = global.bypassLogs.slice(0, 10)
    }

    return Response.json({ success: true })
  } catch (error) {
    console.error("[v0] Failed to store bypass log:", error)
    return Response.json({ error: "Failed to store log" }, { status: 500 })
  }
}

// Extend global type
declare global {
  var bypassLogs: Array<{
    username: string
    avatarUrl: string
    timestamp: string
  }>
}
