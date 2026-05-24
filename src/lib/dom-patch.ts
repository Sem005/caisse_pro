if (typeof window !== 'undefined') {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(child: T): T {
    if (child && child.parentNode !== this) {
      console.warn(
        "[DOM Patch] Prevented removeChild crash: child is not a child of this node.",
        child,
        this
      );
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(newChild: T, refChild: Node | null): T {
    if (refChild && refChild.parentNode !== this) {
      console.warn(
        "[DOM Patch] Prevented insertBefore crash: refChild is not a child of this node.",
        refChild,
        this
      );
      return this.appendChild(newChild);
    }
    return originalInsertBefore.call(this, newChild, refChild) as T;
  };
}
