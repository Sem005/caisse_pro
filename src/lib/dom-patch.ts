if (typeof window !== 'undefined') {
  // 1. Safe removeChild patch
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(child: T): T {
    if (!child) return child;
    
    if (child.parentNode !== this) {
      console.warn(
        "[DOM Patch] Prevented removeChild crash: child is not a child of this node.",
        child,
        this
      );
      return child;
    }
    try {
      return originalRemoveChild.call(this, child) as T;
    } catch (error) {
      console.warn("[DOM Patch] Handled error in removeChild:", error);
      return child;
    }
  };

  // 2. Safe insertBefore patch
  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(newChild: T, refChild: Node | null): T {
    if (refChild && refChild.parentNode !== this) {
      console.warn(
        "[DOM Patch] Prevented insertBefore crash: refChild is not a child of this node.",
        refChild,
        this
      );
      try {
        return this.appendChild(newChild);
      } catch (error) {
        console.warn("[DOM Patch] Handled error in insertBefore appendChild fallback:", error);
        return newChild;
      }
    }
    try {
      return originalInsertBefore.call(this, newChild, refChild) as T;
    } catch (error) {
      console.warn("[DOM Patch] Handled error in insertBefore:", error);
      try {
        return this.appendChild(newChild);
      } catch (e) {
        return newChild;
      }
    }
  };

  // 3. Safe replaceChild patch
  if (Node.prototype.replaceChild) {
    const originalReplaceChild = Node.prototype.replaceChild;
    Node.prototype.replaceChild = function <T extends Node>(newChild: Node, oldChild: T): T {
      if (oldChild && oldChild.parentNode !== this) {
        console.warn(
          "[DOM Patch] Prevented replaceChild crash: oldChild is not a child of this node.",
          oldChild,
          this
        );
        try {
          this.appendChild(newChild);
        } catch (e) {}
        return oldChild;
      }
      try {
        return originalReplaceChild.call(this, newChild, oldChild) as T;
      } catch (error) {
        console.warn("[DOM Patch] Handled error in replaceChild:", error);
        try {
          this.appendChild(newChild);
        } catch (e) {}
        return oldChild;
      }
    };
  }

  // 4. Global error handler for Firestore internal assertions & quota issues
  window.addEventListener('error', (event) => {
    const msg = event.message || (event.error && event.error.message) || '';
    if (
      msg.includes('INTERNAL ASSERTION FAILED') ||
      msg.includes('Quota exceeded') ||
      msg.includes('resource-exhausted')
    ) {
      event.preventDefault();
      event.stopPropagation();
      console.warn('[Global Handler] Caught internal Firestore/Quota notice:', msg);
    }
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason ? (reason.message || String(reason)) : '';
    if (
      msg.includes('INTERNAL ASSERTION FAILED') ||
      msg.includes('Quota exceeded') ||
      msg.includes('resource-exhausted')
    ) {
      event.preventDefault();
      event.stopPropagation();
      console.warn('[Global Handler] Caught unhandled promise rejection notice:', msg);
    }
  });
}
