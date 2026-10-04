import {
  createExchangeRatesRepository,
  createPhoneMediaRepository,
  createPhonesRepository,
  createSettingsRepository,
  type ExchangeRatesRepository,
  type PhoneMediaRepository,
  type PhonesRepository,
  type SettingsRepository,
} from "../repositories";

export interface ApiRepositories {
  phones: PhonesRepository;
  phoneMedia: PhoneMediaRepository;
  exchangeRates: ExchangeRatesRepository;
  settings: SettingsRepository;
}

export function createDefaultRepositories(): ApiRepositories {
  return {
    phones: createPhonesRepository(),
    phoneMedia: createPhoneMediaRepository(),
    exchangeRates: createExchangeRatesRepository(),
    settings: createSettingsRepository(),
  };
}