import type {AppProps} from '../types'
import Bank from './Bank'
import Drive from './Drive'
import Mailbox from './Mailbox'
import Sheets from './Sheets'
import '../../office/office.css'
import './office.css'

export default function OfficeApp(props:AppProps) {
  const Site = {bank:Bank, drive:Drive, mail:Mailbox, sheets:Sheets, books:null}[props.app]
  return Site ? <div className="oak-office"><Site {...props}/></div> : null
}
