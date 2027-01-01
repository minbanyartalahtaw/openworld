import type { DatabaseSync } from 'node:sqlite'

/** The photos the user gave to agents, as small WebP pictures. */
export class Photos {
  constructor(private db: DatabaseSync) {}

  list(): { agent: string; picture: Uint8Array }[] {
    return this.db.prepare('SELECT agent_id, picture FROM photos').all().map((row) => ({ agent: row['agent_id'] as string, picture: row['picture'] as Uint8Array }))
  }

  save(agent: string, picture: Uint8Array | null): void {
    if (picture) this.db.prepare('INSERT INTO photos (agent_id, picture) VALUES (?, ?) ON CONFLICT (agent_id) DO UPDATE SET picture = excluded.picture').run(agent, picture)
    else this.db.prepare('DELETE FROM photos WHERE agent_id = ?').run(agent)
  }

  /** Forgets the photos of agents that cannot come back. */
  sweep(stays: (agent: string) => boolean): void {
    for (const row of this.db.prepare('SELECT agent_id FROM photos').all()) if (!stays(row['agent_id'] as string)) this.save(row['agent_id'] as string, null)
  }
}
