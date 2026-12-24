use soroban_sdk::{Env, MuxedAddress};

use crate::errors::ClearMuxError;
use crate::types::DecodedMuxTarget;

/// Validates a Protocol 30 ("Bell" / CAP-0084) `MuxedAddress` (`W...`) and ensures:
/// 1. Its underlying base address matches this ClearMux contract instance (`C...`).
/// 2. It carries an explicit 64-bit multiplexing identifier (`Some(mux_id)`).
pub fn extract_verified_mux_id(
    env: &Env,
    muxed_destination: &MuxedAddress,
) -> Result<DecodedMuxTarget, ClearMuxError> {
    let base_contract = muxed_destination.address();
    if base_contract != env.current_contract_address() {
        return Err(ClearMuxError::InvalidMuxedAddress);
    }

    let mux_id = muxed_destination
        .id()
        .ok_or(ClearMuxError::InvalidMuxedAddress)?;

    if mux_id == 0 {
        return Err(ClearMuxError::InvalidMuxedAddress);
    }

    Ok(DecodedMuxTarget {
        base_contract,
        mux_id,
    })
}
