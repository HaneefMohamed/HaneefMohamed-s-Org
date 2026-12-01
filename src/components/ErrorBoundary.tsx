import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, ErrorInfo, ReactNode } from "react";

interface ErrorBoundaryProps {
  moduleName: string;
  children: ReactNode;
  onResetToDashboard?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred while rendering this module.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled gracefully by the fallback UI without noisy console output
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          aria-live="assertive"
          className="bg-[#0C1A2E] border border-red-500/35 rounded-xl p-6 max-w-2xl mx-auto my-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-white">
                Module Error in {this.props.moduleName}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                This panel encountered a rendering issue. Other command modules and locally saved Cuddalore records remain intact.
              </p>
              <p className="font-mono text-xs text-red-200 bg-[#07111F] border border-red-500/25 rounded-lg p-2.5 mt-2">
                {this.state.message}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="touch-target inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Module
            </button>
            {this.props.onResetToDashboard && (
              <button
                type="button"
                onClick={() => {
                  this.handleRetry();
                  this.props.onResetToDashboard?.();
                }}
                className="touch-target px-4 py-2 rounded-lg bg-[#07111F] hover:bg-slate-800/70 border border-sky-400/25 text-xs font-medium text-slate-200 transition-colors"
              >
                Return to Command Centre
              </button>
            )}
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
