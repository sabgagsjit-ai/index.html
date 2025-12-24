import { NextResponse } from "next/server"

// In-memory storage for recent bypasses (shared across all users)
// Note: This will reset when the server restarts. For persistent storage, use a database.
let recentBypasses: Array<{
  username: string
  avatarUrl: string
  timestamp: string
}> = []

export async function GET() {
  return NextResponse.json({ bypasses: recentBypasses })
}

export async function POST(request: Request) {
  try {
    const { username, avatarUrl, timestamp } = await request.json()

    // Add new bypass to the beginning of the array
    recentBypasses.unshift({
      username,
      avatarUrl,
      timestamp,
    })

    // Keep only the last 5 bypasses
    if (recentBypasses.length > 5) {
      recentBypasses = recentBypasses.slice(0, 5)
    }

    return NextResponse.json({ success: true, bypasses: recentBypasses })
  } catch (error) {
    console.error("Error adding bypass:", error)
    return NextResponse.json({ error: "Failed to add bypass" }, { status: 500 })
  }
}
