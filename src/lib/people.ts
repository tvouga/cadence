/** Contact suggestion for the attendee field. */
export interface Person {
  name: string
  email: string
}

interface GraphPerson {
  displayName?: string
  scoredEmailAddresses?: { address?: string }[]
  emailAddresses?: { address?: string }[]
}

/**
 * Search the signed-in user's relevant people (colleagues, frequent contacts)
 * via Microsoft Graph. Returns [] on any error so the UI degrades to plain
 * email entry. Requires a People.Read token.
 */
export async function searchPeople(
  token: string,
  query: string,
): Promise<Person[]> {
  const q = query.trim()
  if (q.length < 2) return []
  try {
    // People API wants the bare term (no quotes, unlike message/directory search).
    const url =
      `https://graph.microsoft.com/v1.0/me/people?$search=${encodeURIComponent(q)}` +
      `&$select=displayName,scoredEmailAddresses,emailAddresses&$top=7`
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, ConsistencyLevel: 'eventual' },
    })
    if (!res.ok) return []
    const data = (await res.json()) as { value?: GraphPerson[] }
    const out: Person[] = []
    const seen = new Set<string>()
    for (const p of data.value ?? []) {
      const email =
        p.scoredEmailAddresses?.[0]?.address || p.emailAddresses?.[0]?.address
      if (!email || seen.has(email.toLowerCase())) continue
      seen.add(email.toLowerCase())
      out.push({ name: p.displayName || email, email })
    }
    return out
  } catch {
    return []
  }
}

/** Loose email shape check for free-typed entries. */
export function looksLikeEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
}
