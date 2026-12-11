import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  error: Error | null;
};

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <main
          role="alert"
          className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6"
        >
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="text-base">{this.state.error.message}</p>
          <button
            type="button"
            className="min-h-12 min-w-12 rounded-lg bg-slate-900 px-4 text-base text-white"
            aria-label="Try again"
            onClick={this.handleRetry}
          >
            Try again
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
