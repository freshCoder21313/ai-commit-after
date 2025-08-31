import fetch from 'node-fetch';
import * as vscode from 'vscode';
import { CustomAISource } from './config';

export interface Message {
  role: string;
  content: string;
}

export class CustomAIAPIClient {
  private endpoint: string;
  private apiKey?: string;
  private modelId: string;

  constructor(source: CustomAISource) {
    this.endpoint = source.endpoint;
    this.apiKey = source.apiKey;
    this.modelId = source.modelId;
  }

  async generateCompletion(messages: Message[]): Promise<string> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.apiKey) {
        headers['Authorization'] = `Bearer ${this.apiKey}`;
      }

      const requestBody = {
        model: this.modelId,
        messages: messages, // Use the passed messages array directly
        temperature: 0.7, // Default temperature
      };

      console.log('Custom AI API Request:', JSON.stringify(requestBody, null, 2)); // Log request

      const response = await fetch(`${this.endpoint}/chat/completions`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(requestBody),
      });

      const responseText = await response.text(); // Read response as text first
      console.log('Custom AI API Response:', responseText); // Log raw response

      if (!response.ok) {
        throw new Error(`API request failed with status ${response.status}: ${response.statusText}. Response: ${responseText}`);
      }

      const data = JSON.parse(responseText); // Parse as JSON

      // Assuming a structure similar to OpenAI's chat completions
      if (data.choices && data.choices.length > 0 && data.choices[0].message && data.choices[0].message.content) {
        return data.choices[0].message.content;
      } else {
        throw new Error(`Unexpected API response structure: ${responseText}`);
      }
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to generate completion from custom AI source: ${error.message}`);
      throw error;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      // Attempt a dummy completion request to test the connection
      await this.generateCompletion([{ role: 'user', content: 'Hello, world!' }]);
      return true;
    } catch (error) {
      vscode.window.showErrorMessage(`Test connection failed for custom AI source: ${error.message}`);
      return false;
    }
  }
}

export function createCustomAIAPIClient(source: CustomAISource): CustomAIAPIClient {
  return new CustomAIAPIClient(source);
}
