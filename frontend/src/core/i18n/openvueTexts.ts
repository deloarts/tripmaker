/** The texts a language gives OpenVue's components, as `openvue/<code>.ts` exports them. */
export interface OpenVueTexts {
  [key: string]: string | string[] | Record<string, string>
  aria: Record<string, string>
}
