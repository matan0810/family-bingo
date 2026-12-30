import { Component, type ErrorInfo, type ReactNode } from 'react';
import { I18nContext } from '../i18n/context';
import { sendError } from '../server/sendError';

interface State {
  failed: boolean;
}

/**
 * A render error anywhere below shows what happened and a way back, not a blank page. A class,
 * because React offers error boundaries only through the class lifecycle.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  static contextType = I18nContext;
  declare context: React.ContextType<typeof I18nContext>;
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unexpected render error:', error, info.componentStack);
    sendError(error, true);
  }

  goHome = () => {
    window.location.hash = '#/';
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    const { t } = this.context;
    return (
      <main className="failed">
        <h1>{t.errorTitle}</h1>
        <p>{t.errorText}</p>
        <button type="button" onClick={this.goHome}>
          {t.errorHome}
        </button>
      </main>
    );
  }
}
