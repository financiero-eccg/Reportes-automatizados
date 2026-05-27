import { Component } from 'react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Error capturado:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
          <div className="bg-white border border-red-200 rounded-2xl p-8 max-w-lg w-full shadow-lg text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">⚠️</span>
            </div>
            <h2 className="font-display font-bold text-navy-900 text-lg mb-2">
              Algo salió mal
            </h2>
            <p className="text-sm text-gray-500 font-sans mb-4">
              Ocurrió un error inesperado en la aplicación.
            </p>
            {this.state.error && (
              <pre className="text-xs text-left bg-red-50 border border-red-100 rounded-lg p-3 text-red-600 overflow-auto max-h-40 mb-4 font-mono">
                {this.state.error.message}
              </pre>
            )}
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-5 py-2 rounded-lg text-sm font-sans font-medium bg-navy-800 text-white hover:bg-navy-700 transition-colors"
            >
              Intentar de nuevo
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
