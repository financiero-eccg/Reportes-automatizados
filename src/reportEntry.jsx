import React from 'react'
import ReactDOM from 'react-dom/client'
import { ReportViewer } from './components/report/ReportViewer'
import './index.css'

const data = window.__REPORT_DATA__

if (data) {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <ReportViewer
      client={data.client}
      preloadedData={data}
      onClose={() => {}}
    />
  )
}
