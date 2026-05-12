import axios from 'axios';
import { config } from '../config/env.js';

class MCPClient {
  constructor() {
    this.apiRoot = config.swiggy.mcpApiRoot;
  }

  /**
   * Calls a tool on the Swiggy MCP server.
   * @param {string} module - The MCP module to target (e.g., 'im', 'dineout').
   * @param {string} toolName - Name of the tool to call.
   * @param {object} args - Arguments for the tool.
   * @param {string} swiggyToken - Swiggy access token.
   * @returns {Promise<object>} - The parsed result data.
   */
  async callTool(module, toolName, args, swiggyToken) {
    try {
      const url = `${this.apiRoot}/${module}`;
      const response = await axios.post(
        url,
        {
          jsonrpc: '2.0',
          method: 'tools/call',
          params: {
            name: toolName,
            arguments: args
          },
          id: Date.now()
        },
        {
          headers: {
            'Authorization': `Bearer ${swiggyToken}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/event-stream',
            'mcp-protocol-version': '2024-11-05'
          }
        }
      );

      const { result, error } = response.data;

      if (error) {
        throw new Error(error.message || `MCP Error: ${JSON.stringify(error)}`);
      }

      // The result.content[0].text contains the JSON string of the tool's response
      const content = result.content?.[0]?.text;
      if (!content) {
        throw new Error('MCP returned empty content');
      }

      return JSON.parse(content);
    } catch (err) {
      if (err.response?.status === 401) {
        const error = new Error('Swiggy session expired');
        error.status = 401;
        throw error;
      }
      
      console.error(`[MCPClient] Error calling ${toolName}:`, err.message);
      throw err;
    }
  }
}

export const mcpClient = new MCPClient();
