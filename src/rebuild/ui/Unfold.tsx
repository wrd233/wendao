import { Component, Suspense, type ReactNode } from 'react'
import { Action } from './controls'

type Props = { title: string; children: ReactNode; back: () => void }

// A failed optional chunk must leave the current book available. No retry
// reload, reset or optimistic mutation is dispatched by a failed import.
class OptionalSection extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  render() {
    const { title, children, back } = this.props
    const fallback = <div className="g20-wait">
      <p role={this.state.failed ? 'alert' : 'status'}>{this.state.failed
        ? title + '未能展开，请返回后检查连接并重读本卷。'
        : '正在展开' + title + '…'}</p>
      <Action name="unfold-back" onClick={back}>返回</Action>
    </div>
    return this.state.failed ? fallback : <Suspense fallback={fallback}>{children}</Suspense>
  }
}

// Applying the React lifecycle here avoids introducing an unrelated utility
// into the classic entry's whole-project CSS scan.
export const Unfold = Object.assign(OptionalSection, {
  getDerivedStateFromError() { return { failed: true } },
})
