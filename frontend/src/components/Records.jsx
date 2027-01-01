import React from 'react';

export default function Records({ customers, onOpen }) {
  return (
    <section id="records" className="records">
      <div className="wrap">
        <div className="intro">
          <h2>Check it against the records</h2>
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Customer records">
          <table>
            <thead>
              <tr><th scope="col">Customer</th><th scope="col" className="num">Months</th><th scope="col" className="num">Bill</th><th scope="col" className="num">Complaints</th><th scope="col" className="num">Support calls</th><th scope="col">Outcome</th><th scope="col"><span className="sr-only">Action</span></th></tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.customer}>
                  <th scope="row">{c.customer}</th>
                  <td className="num">{c.months}</td>
                  <td className="num">${c.monthly_bill.toFixed(2)}</td>
                  <td className="num">{c.complaints}</td>
                  <td className="num">{c.support_calls}</td>
                  <td><span className="outcome"><i className={c.churn === 'Yes' ? 'key-left' : 'key-stay'} />{c.churn === 'Yes' ? 'Left' : 'Stayed'}</span></td>
                  <td><button type="button" className="row-button" onClick={() => onOpen(c)} aria-label={`Test ${c.customer}`}>Test</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
