import { Component, type ReactNode } from 'react';

interface Props {
  message: string;
  actionLabel: string;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class RouteChunkBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="app-route-error" role="alert">
          <p>{this.props.message}</p>
          <button className="btn btn-primary btn-small" onClick={() => window.location.reload()}>{this.props.actionLabel}</button>
        </div>
      );
    }
    return this.props.children;
  }
}
