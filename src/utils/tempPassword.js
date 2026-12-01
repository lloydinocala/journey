// Asks for a temporary password and sets it, so the person can sign in without an email link.
// They're made to choose their own password the first time they sign in with it.
export async function setTempPassword(supabase, member) {
  const pw = window.prompt(`Temporary password for ${member.full_name || member.email} (at least 8 characters).\n\nTell them in person. They'll choose their own password when they sign in.`)
  if (pw === null) return { cancelled: true }
  if (pw.trim().length < 8) return { error: 'The temporary password must be at least 8 characters.' }
  const { data, error } = await supabase.functions.invoke('team-set-password', { body: { user_id: member.id, password: pw.trim() } })
  if (data?.error) return { error: data.error }
  if (error) { try { const b = await error.context?.json(); if (b?.error) return { error: b.error } } catch { /* generic */ } return { error: error.message } }
  return { ok: true }
}
