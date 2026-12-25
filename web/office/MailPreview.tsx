import type { Mail } from '../../contract'

export function MailPreview({mail}: {mail: Pick<Mail, 'thread' | 'subject' | 'body'>}) {
  return <>
    <span className="gm-subject" data-thread-id={mail.thread}>{mail.subject || '(no subject)'}</span>
    <span className="gm-preview"><span className="gm-separator">&nbsp;-&nbsp;</span>{mail.body}</span>
  </>
}
