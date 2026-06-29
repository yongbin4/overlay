import { Component } from 'react';

// Last line of defense: if any render throws, show a branded fallback instead of a white screen.
export class PlanErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('[PlanErrorBoundary]', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="boundary">
          <div className="boundary__mark">✦</div>
          <h3>Overlay hit a snag rendering this plan.</h3>
          <p>The last command produced something unexpected. Try rephrasing it.</p>
          <button onClick={() => this.setState({ error: null })}>Dismiss</button>
        </div>
      );
    }
    return this.props.children;
  }
}
