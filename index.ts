import { bgBlue, bgHex, bgRed, cyan, magenta, red, white } from "ansis"
import { isBrowser } from "browser-or-node"
import { default as sortKeys } from "sort-keys"
import { match } from "ts-pattern"

const timestamp = /*#__PURE__*/ new Intl.DateTimeFormat("en-US", {
  day: "2-digit",
  fractionalSecondDigits: 3,
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "2-digit",
  second: "2-digit",
  year: "numeric"
})

const getTimestamp = (): string => {
  const parts = Object.fromEntries(timestamp.formatToParts(new Date()).map(({ type, value }) => [type, value]))

  return white(
    `${parts["month"]}/${parts["day"]}/${parts["year"]} @ ${parts["hour"]}:${parts["minute"]}:${parts["second"]}.${parts["fractionalSecond"]}`
  )
}

const handleObject = (obj: object): void => {
  if (isBrowser) {
    console.groupCollapsed("Click for more information...")
  }

  console.dir(obj, {
    depth: null
  })

  if (isBrowser) {
    console.groupEnd()
  }
}

/** Shows error messages in console
 * @param objs Data (primitives or objects) to display */
const error = (...objs: unknown[]): void => {
  if (objs.length === 0) {
    return
  }

  console.error(bgRed(white(" ERROR ")) + red(" [") + getTimestamp() + red("] "))

  for (const obj of objs) {
    if (typeof obj === "object" && obj !== null) {
      if (obj instanceof Error) {
        console.error(red(" ⤷"), `${obj.name}: ${obj.message}`)
      }

      console.info(red(" ⤵︎"), `[object ${Array.isArray(obj) ? "Array" : "Object"}]${red(":")}`)

      handleObject(obj)
    } else {
      console.error(red(" ⤷"), obj)
    }
  }
}

/** Shows info messages in console
 * @param objs Data (primitives or objects) to display */
const info = (...objs: unknown[]): void => {
  if (objs.length === 0) {
    return
  }

  console.info(bgBlue(white(" INFO ")) + cyan(" [") + getTimestamp() + cyan("] "))
  for (const obj of objs) {
    if (typeof obj === "object" && obj !== null) {
      console.info(cyan(" ⤵︎"), `[object ${Array.isArray(obj) ? "Array" : "Object"}]${cyan(":")}`)

      handleObject(obj)
    } else {
      console.info(cyan(" ⤷"), obj)
    }
  }
}

const MS_PER_SEC = 1000

type NonEmpty<T> = keyof T extends never ? never : T

type VarsType = Record<string, string | number | boolean | Date | string[] | undefined | null>

/** Shows variables in console
 * @param vars Variables
 * @param redacted Variables to redact */
const printVars = async <T extends VarsType>(vars: NonEmpty<T>, redacted: (keyof T)[] = []): Promise<void> => {
  const varsCopy: VarsType = sortKeys({ ...vars })

  if (Object.hasOwn(varsCopy, "COLOR")) {
    const { colord } = await import("colord")
    const c = colord(String(varsCopy["COLOR"] ?? ""))
    if (c.isValid()) {
      const [{ extend }, { default: namesPlugin }] = await Promise.all([
        import("colord"),
        import("colord/plugins/names")
      ])
      extend([namesPlugin])

      const cHex = c.toHex()

      // biome-ignore lint/nursery/useAtomicUpdates: varsCopy will not change
      varsCopy["COLOR"] = `${cHex} » ${c.toName({ closest: true })} ${bgHex(cHex)("  ")}`
    }
  }

  type V = T[keyof T]

  console.table(
    Object.fromEntries(
      Object.keys(varsCopy).map((k: string) => [
        k,
        // biome-ignore lint/nursery/noUnsafeTypeAssertion: keep wide
        match<V, string | number | boolean>(varsCopy[k] as V)
          .when(
            (): boolean => redacted.includes(k satisfies keyof T),
            (): string => red("[REDACTED]")
          )
          .when(
            (s: unknown): s is string => typeof s === "string",
            (s: string): string => (s === "" ? cyan("[BLANK]") : s)
          )
          .when(
            (d: unknown): d is Date => d instanceof Date,
            (date: Date): string => `${Math.floor(date.getTime() / MS_PER_SEC)} ${magenta.italic("(secs)")}`
          )
          .when(
            (s: unknown): s is string[] => Array.isArray(s) && s.every((i: unknown) => typeof i === "string"),
            (s: string[]): string => {
              const len = magenta.italic`[${s.length}]`
              return `${s.join(", ")} ${len}`
            }
          )
          .when(
            (n: unknown): n is number => typeof n === "number",
            (n: number): string | number => (Number.isNaN(n) ? cyan("[NaN]") : n)
          )
          .when(
            (b: unknown): b is boolean => typeof b === "boolean",
            (b: boolean): boolean => b
          )
          .when(
            (u: unknown): u is undefined => typeof u === "undefined",
            (): string => cyan("[UNDEFINED]")
          )
          .when(
            (n: null): n is null => n === null,
            (): string => cyan("[NULL]")
          )
          .otherwise((val: unknown): never => {
            throw new Error(`Unknown type for ${k}: ${typeof val}`) // * NOTE: should never happen because of VarsType
          })
      ])
    )
  )
}

export { error, info, printVars }
