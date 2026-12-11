// The shape of coord-lang/avalanche.json, the Avalanche rows of the coord language that src/ reads. The values come only from that
// file (scripts/vendor.mjs writes it); this schema refuses a copy that lost a field or changed its form.
//   cue vet -c cue/avalanche.cue coord-lang/avalanche.json
#Address: =~"^0x[0-9a-fA-F]{40}$"

generated_from: string & !=""
network:        =~"^eip155:[1-9][0-9]*$"
chain_id:       int & >0
token: {
	symbol:   string & !=""
	address:  #Address
	decimals: int & >=0 & <=18
	// the domain the token's own EIP-712 signature check uses (EIP-3009 TransferWithAuthorization)
	eip712: {name: string & !="", version: string & !=""}
}
facilitator: {
	id:           string & !=""
	url:          =~"^https://"
	docs:         =~"^https://"
	x402_version: 2
	scheme:       "exact"
	// how the facilitator reads a v2 body: the standard fields, or `resource` and `accepted` at the top level as well
	body: "standard" | "top-level"
}
gas: string | null

// the chain id is the network's own
_chain: network & "eip155:\(chain_id)"
