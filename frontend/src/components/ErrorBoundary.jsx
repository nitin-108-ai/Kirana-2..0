import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto my-10 bg-white rounded-2xl border border-red-200 p-6 shadow-sm text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {this.props.title || 'Something went wrong'}
          </h2>
          <p className="text-xs text-slate-600">
            {this.state.error?.message || 'An unexpected display error occurred. Your data is safe.'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reload Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
