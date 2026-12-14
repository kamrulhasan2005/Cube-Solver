declare module 'cubejs' {
  class Cube {
    constructor(other?: Cube);
    static initSolver(): void;
    static fromString(str: string): Cube;
    static random(): Cube;
    static scramble(): string;
    static inverse(alg: string): string;
    move(alg: string): this;
    solve(maxDepth?: number): string;
    isSolved(): boolean;
    asString(): string;
    clone(): Cube;
  }
  export = Cube;
}
