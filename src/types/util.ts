type Provider =
  | "OpenAI"
  | "Claude"
  | "Google"
  | "Moonshot"
  | "Deepseek"
  | "Qwen"
  | "Z.ai"
  | "MiniMax"
  | "xAI"
  | "Meta"
  | "Mistral";
type Unit = "Tokens" | "Words" | "Characters";
type Pricing = {
  inputCostInDollarsPerMillionTokens: number;
  outputCostInDollarsPerMillionTokens: number;
};

type ProviderDetails = {
  id: string;
  name: Provider;
  model: string;
  price: Pricing;
};

type IOUnits = {
  inputUnits: number;
  outputUnits: number;
  numberOfCalls: number;
};

type PriceTableProps = {
  providers: ProviderDetails[];
  unit: Unit;
  currency: string;
  ioUnits: IOUnits;
  conversionRate: number;
  providerFilter?: string;
  globalFilter?: string;
};

type NumberInputProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  suffix?: string;
};

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
};

type PriceTableFields = {
  id: string;
  provider: Provider;
  model: string;
  inputCost: number;
  outputCost: number;
  totalCost: number;
};

export type {
  IOUnits,
  NumberInputProps,
  PriceTableFields,
  PriceTableProps,
  Pricing,
  Provider,
  ProviderDetails,
  SelectFieldProps,
  Unit,
};
