import type { Mail, MailHeaders } from '../contract'

export function replyAddresses(message: Mail): Pick<Mail, 'from' | 'to'>
export function baseSubject(subject: string): string
export function splitRecipients(value: string): string[]
export function messageId(mail: Mail): string
export function replyHeaders(parent: Mail): {mode:'reply', inReplyTo:string, references:string[]}
export function forwardFields(parent: Mail): {mode:'forward', forwardedFrom:string, thread:string, to:string, subject:string, body:string, attachments:string[]}
export function replyContext(messages: Mail[], draft: Mail): { original?: Mail; changed?: boolean }
export function mailRequest<T extends Mail>(messages: Mail[], draft: T): T & {threadId:string}
export function routeMail(messages: Mail[], mail: Mail & {threadId?:string}, prior: Mail | undefined, newThread: () => string): MailHeaders & {thread:string}
