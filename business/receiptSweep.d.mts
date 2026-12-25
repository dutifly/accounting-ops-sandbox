import type { MailboxOwner, Store } from '../contract'
import type { SourceFile } from '../web/accounting/types'

export declare const summitCompanyName: string
export declare const summitMailboxOwner: MailboxOwner
export declare const hannah: string
export declare const derek: string
export declare const driveReceiptFiles: SourceFile[]
export declare function createSummitStore(): Store
export declare function ensureSummitStore(store: Store): boolean
