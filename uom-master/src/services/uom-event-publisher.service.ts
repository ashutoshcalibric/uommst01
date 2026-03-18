import { Injectable, Logger } from '@nestjs/common';
import { MasterUom } from '../entities/master-uom.entity';

@Injectable()
export class UomEventPublisher {
  private readonly logger = new Logger(UomEventPublisher.name);

  async publishUomActivated(uom: MasterUom): Promise<void> {
    const event = {
      id: uom.id,
      uom_code: uom.uomCode,
      uom_name: uom.uomName,
      uom_class: uom.uomClass,
      global_factor: uom.globalFactor,
      decimal_precision: uom.decimalPrecision,
      is_base_standard: uom.isBaseStandard,
      status: uom.status,
      timestamp: new Date().toISOString(),
    };

    try {
      // In a real implementation, this would publish to Kafka
      // For now, we'll log the event (can be extended to actual Kafka publishing)
      this.logger.log(`Publishing UomActivated event: ${JSON.stringify(event)}`);
      
      // TODO: Implement actual Kafka publishing
      // await this.kafkaClient.emit('ccp.uom.activated', event);
      
      // For now, simulate successful publish
      await this.simulateKafkaPublish('ccp.uom.activated', event);
      
    } catch (error) {
      this.logger.error(`Failed to publish UomActivated event for UOM ${uom.id}:`, error);
      // TODO: Implement transactional outbox pattern for guaranteed delivery
      throw error;
    }
  }

  async publishUomDeactivated(uom: MasterUom, reason?: string): Promise<void> {
    const event = {
      id: uom.id,
      uom_code: uom.uomCode,
      uom_class: uom.uomClass,
      status: uom.status,
      reason: reason || 'Manual deactivation',
      timestamp: new Date().toISOString(),
    };

    try {
      this.logger.log(`Publishing UomDeactivated event: ${JSON.stringify(event)}`);
      
      // TODO: Implement actual Kafka publishing
      // await this.kafkaClient.emit('ccp.uom.deactivated', event);
      
      await this.simulateKafkaPublish('ccp.uom.deactivated', event);
      
    } catch (error) {
      this.logger.error(`Failed to publish UomDeactivated event for UOM ${uom.id}:`, error);
      throw error;
    }
  }

  async publishUomReactivated(uom: MasterUom): Promise<void> {
    const event = {
      id: uom.id,
      uom_code: uom.uomCode,
      uom_class: uom.uomClass,
      status: uom.status,
      timestamp: new Date().toISOString(),
    };

    try {
      this.logger.log(`Publishing UomReactivated event: ${JSON.stringify(event)}`);
      
      // TODO: Implement actual Kafka publishing
      // await this.kafkaClient.emit('ccp.uom.reactivated', event);
      
      await this.simulateKafkaPublish('ccp.uom.reactivated', event);
      
    } catch (error) {
      this.logger.error(`Failed to publish UomReactivated event for UOM ${uom.id}:`, error);
      throw error;
    }
  }

  private async simulateKafkaPublish(topic: string, event: any): Promise<void> {
    // Simulate async operation
    return new Promise((resolve) => {
      setTimeout(() => {
        this.logger.log(`Event published to topic ${topic}: ${JSON.stringify(event)}`);
        resolve();
      }, 10);
    });
  }
}
