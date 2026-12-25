// The US demo snapshot is fixed so overdue filters remain stable across resets.
export const asOf = '2026-12-14'

// The bills list includes payroll entries, while the homepage excludes them.
export function isPayroll(row) {
  return row.ref === 'PR-0002'
}

function entry(id, contact, ref, date, deadline, paid, due, {draft=false, received}={}) {
  return {id,contact,ref,date,deadline,paid,due,received,sent:!draft,status:draft?'draft':due?'awaiting':'paid'}
}

export function createXeroDocuments() {
  const invoices = [
    entry('INV-0038','Bayside Club','GB1-White','2026-12-05','2026-12-15',0,23400),
    entry('INV-0040','Rex Media Group','Monthly support','2026-12-04','2026-12-19',0,55000,{draft:true}),
    entry('INV-0039','Hamilton Smith Ltd','Monthly support','2026-12-04','2026-12-19',0,55000,{draft:true}),
    entry('INV-0037','Marine Systems','Ref MK815','2026-12-04','2026-12-14',0,39600),
    entry('INV-0036','Basket Case','','2026-12-03','2026-12-13',0,91455),
    entry('INV-0034','City Limousines','P/O 9711','2026-12-02','2026-12-12',0,65000),
    entry('INV-0047','Petrie McLoud Watson & Associates','Consulting','2026-12-01','2026-12-08',250000,0,{received:'2026-12-07'}),
    entry('INV-0046','Boom FM','Consulting','2026-12-01','2026-12-08',270625,0,{received:'2026-12-06'}),
    entry('INV-0045','Boom FM','Training','2026-11-28','2026-12-05',50000,0,{received:'2026-12-06'}),
    entry('INV-0035','Ridgeway University','P/O CRM08-12','2026-11-25','2026-12-05',0,618750),
    entry('INV-0044','Bank West','Website','2026-11-23','2026-11-30',50000,0,{received:'2026-12-03'}),
    entry('INV-0043','City Agency','Golf Balls','2026-11-23','2026-11-30',9600,0,{received:'2026-12-02'}),
    entry('INV-0033','DIISR - Small Business Services','Yr Ref W08-143','2026-11-08','2026-11-28',25000,0,{received:'2026-11-16'}),
    entry('INV-0024','Boom FM','Training','2026-11-07','2026-11-17',100000,0,{received:'2026-11-16'}),
    entry('INV-0022','Petrie McLoud Watson & Associates','Portal Proj','2026-11-06','2026-11-16',140725,0,{received:'2026-11-15'}),
    entry('INV-0021','Boom FM','Training','2026-11-04','2026-11-14',0,0),
    entry('INV-0028','City Limousines','Book','2026-11-01','2026-11-11',0,1995),
    entry('INV-0027','DIISR - Small Business Services','Yr Ref W08-143','2026-10-28','2026-11-11',57937,27063,{received:'2026-11-10'}),
    entry('INV-0020','Ridgeway University','P/O CRM08-12','2026-10-22','2026-11-01',618750,0),
    entry('INV-0032','Rex Media Group','Monthly Support','2026-10-20','2026-10-30',54125,0),
    entry('INV-0031','Port & Philip Freight','Monthly Support','2026-10-20','2026-10-30',54125,0),
    entry('INV-0030','Young Bros Transport','Monthly Support','2026-10-20','2026-10-30',54125,0),
    entry('INV-0029','Hamilton Smith Ltd','Monthly Support','2026-10-20','2026-10-30',54125,0),
    entry('INV-0023','City Limousines','P/O 9711','2026-10-11','2026-10-21',0,25000),
    entry('INV-0018','City Agency','Workshop','2026-10-04','2026-10-14',32980,0),
    entry('INV-0019','Bank West','Training','2026-09-20','2026-09-30',150000,0),
    entry('INV-0011','Ridgeway University','RPT400-1','2026-09-11','2026-09-21',250000,0),
    entry('INV-0017','City Limousines','P/O 9711','2026-09-10','2026-09-20',0,25000),
  ]
  const bills = [
    entry('B01','Capital Cab Co','CS815','2026-12-06','2026-12-26',0,24200),
    entry('B02','Bayside Wholesale','GB1-White','2026-12-04','2026-12-15',0,84000),
    entry('B03','MCO Cleaning Services','M000471','2026-12-03','2026-12-10',20000,0),
    entry('B04','Young Bros Transport','ABC','2026-12-03','2026-12-14',0,12503),
    entry('B05','ABC Furniture','150','2026-12-03','2026-12-13',0,115000),
    entry('B06','Swanston Security','RPT652-1','2026-12-01','2026-12-11',0,5954),
    entry('B07','Business Books','RPT612-1','2026-12-01','2026-12-01',0,2900),
    entry('B08','US Treasury','PR-0002','2026-12-01','2026-12-17',0,69523),
    entry('B09','US Treasury','PR-0002','2026-12-01','2026-12-17',0,51347),
    entry('B10','Grouped Payslip','PR-0002','2026-12-01','2026-12-01',255507,0),
    entry('B11','US Treasury','PR-0002','2026-12-01','2026-12-17',0,7270),
    entry('B12','US Treasury','PR-0002','2026-12-01','2026-12-17',0,136320),
    entry('B13','Grouped Payslip','PR-0002','2026-12-01','2026-12-01',200849,0),
    entry('B14','State Taxing Authority','PR-0002','2026-12-01','2027-01-02',0,24538),
    entry('B15','Grouped Payslip','PR-0002','2026-12-01','2026-12-01',231940,0),
    entry('B16','Bayside Club','','2026-12-01','2026-12-11',0,13000),
    entry('B17','PowerDirect','RPT644-1','2026-11-30','2026-12-10',0,10860),
    entry('B18','Net Connect','RPT680-1','2026-11-29','2026-12-09',0,5413),
    entry('B19','SMART Agency','SM0210','2026-11-21','2026-12-01',0,250000),
    entry('B20','SMART Agency','SM0195','2026-10-21','2026-10-31',0,200000),
    entry('B21','Central Copiers','945-Ocon','2026-09-14','2026-09-24',90000,16356),
  ]
  return { invoices, bills }
}
