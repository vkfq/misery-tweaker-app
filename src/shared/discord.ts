export interface DiscordProfile {
  id: string
  username: string
  displayName: string
  avatar: string
  createdAt: string // ISO
  memberSince: string | null // ISO, join date in DISCORD_GUILD_ID
  role: string | null
  server: { name: string; members: number | null; online: number | null } | null
}

export interface DiscordState {
  configured: boolean // .env has client id + secret
  profile: DiscordProfile | null
  rpc: boolean // connected to the local Discord client
  error?: string
}
