// Snapshot of the demo company's reporting widgets. Monetary values are USD cents.
export function createXeroOverview() {
  return {
    cashFlow: [
      { label:'Jul', inflow:120000, outflow:10575 },
      { label:'Aug', inflow:50000, outflow:10650 },
      { label:'Sep', inflow:366500, outflow:360626 },
      { label:'Oct', inflow:282980, outflow:390950 },
      { label:'Nov', inflow:1158912, outflow:1834641 },
      { label:'Dec', inflow:633725, outflow:899146 },
    ],
    income:3692611, expenses:4282756, profitChangePercent:-815,
    watchlist: [
      { code:'140', name:'Inventory', month:0, ytd:0 },
      { code:'400', name:'Sales', month:721499, ytd:3692611 },
      { code:'600', name:'Advertising', month:0, ytd:1045375 },
      { code:'620', name:'Entertainment', month:0, ytd:5360 },
    ],
    claims: { name:'Claire Lin', initials:'CL', count:3, amount:81701, payCount:2, payAmount:47679 },
  }
}

export function cashTotals(overview) {
  return overview.cashFlow.reduce((sum,row)=>({
    inflow:sum.inflow+row.inflow, outflow:sum.outflow+row.outflow
  }),{inflow:0,outflow:0})
}
