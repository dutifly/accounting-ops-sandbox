export function replyAddresses(message) {
  return message.folder === 'Inbox'
    ? { from: message.to, to: message.replyTo || message.from }
    : { from: message.from, to: message.to }
}

export function baseSubject(subject) {
  return subject.trim().replace(/^(?:re:\s*)+/i, '')
}

export function splitRecipients(value) {
  // A quoted display name can contain a comma, e.g. "Doe, Jane" <jane@example.com>.
  return value.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(address => address.trim())
}

// Older records have mailbox-local IDs, sometimes reused across threads.
export function messageId(mail) {
  return mail.messageId || `<${encodeURIComponent(mail.id)}.${encodeURIComponent(mail.thread)}@mail.pineandtrail.example>`
}

// RFC 5322 §3.6.4: extend the parent's chain, falling back to its single In-Reply-To.
export function replyHeaders(parent) {
  const id = messageId(parent)
  const chain = parent.references?.length ? parent.references :
    parent.inReplyTo?.startsWith('<') ? [parent.inReplyTo] : []
  return { mode: 'reply', inReplyTo: id, references: [...chain, id] }
}

export function forwardFields(parent) {
  return {
    mode: 'forward', forwardedFrom: messageId(parent), to: '', thread: '',
    subject: 'Fwd: ' + parent.subject, attachments: parent.attachments ?? [],
    body: ['', '', '---------- Forwarded message ---------', 'From: ' + parent.from,
      'Date: ' + parent.date + (parent.time ? ' ' + parent.time : ''),
      'Subject: ' + parent.subject, 'To: ' + parent.to, '', parent.body].join('\n'),
  }
}

export function replyContext(messages, draft) {
  if (draft.mode === 'compose' || draft.mode === 'forward') return {}
  const parents = messages.filter(m => m.folder !== 'Drafts')
  const subject = baseSubject(draft.subject)
  const thread = parents.filter(m => m.thread === draft.thread)
  const original = draft.inReplyTo !== undefined
    ? parents.find(m => messageId(m) === draft.inReplyTo) ?? thread.find(m => m.id === draft.inReplyTo)
    : thread.find(m => baseSubject(m.subject) === subject) ?? thread[0]
  return { original, changed: !!original && baseSubject(original.subject) !== subject }
}

export function mailRequest(messages, draft) {
  const { original } = replyContext(messages, draft)
  return { ...draft, threadId: draft.thread, mode: draft.mode ?? 'compose',
    ...(original && replyHeaders(original)) }
}

// Resolve the source against this mailbox. Never use the recipient or a subject prefix to select a thread.
export function routeMail(messages, mail, prior, newThread) {
  if (mail.threadId !== undefined && mail.threadId !== mail.thread) throw Error('Conflicting conversation IDs.')
  const { original, changed } = replyContext(messages, mail)
  const mode = mail.mode ?? (original ? 'reply' : 'compose')
  if (mode === 'reply') {
    if (!original || mail.forwardedFrom !== undefined ||
        (mail.thread && mail.thread !== original.thread && prior?.inReplyTo !== messageId(original))) {
      throw Error('Original message not found.')
    }
    const headers = replyHeaders(original)
    if (mail.references !== undefined && JSON.stringify(mail.references) !== JSON.stringify(headers.references)) {
      throw Error('Invalid reply references.')
    }
    const detached = prior && prior.thread !== original.thread
    if (detached) return { ...headers, thread: prior.thread }
    return { ...headers, thread: changed ? newThread() : original.thread }
  }
  if (mail.inReplyTo !== undefined || mail.references !== undefined || (mail.thread && !prior)) {
    throw Error('Invalid conversation for this message.')
  }
  if (mode === 'forward') {
    if (!messages.some(m => m.folder !== 'Drafts' && messageId(m) === mail.forwardedFrom)) throw Error('Forwarded message not found.')
    return { mode, forwardedFrom: mail.forwardedFrom, thread: prior?.thread || newThread() }
  }
  if (mode !== 'compose' || mail.forwardedFrom !== undefined) throw Error('Invalid message type.')
  return { mode, thread: prior?.thread || newThread() }
}
